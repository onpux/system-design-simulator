import { createPrng } from './prng.ts';
import type {
  BreakerState,
  DlqEntry,
  NodeStatus,
  SimEvent,
  SimulationConfig,
  SimulationMetrics,
} from './types.ts';

interface SimMessage {
  id: string;
  idempotencyKey: string;
  createdAt: number;
  attempts: number;
  nextTryAt: number;
  isDuplicate: boolean;
}

interface WorkerSlot {
  busyUntil: number;
  message: SimMessage | null;
}

export const CONFIG_LIMITS = {
  seed: { min: 0, max: 0xffffffff },
  arrivalRate: { min: 0, max: 25 },
  queueCapacity: { min: 1, max: 60 },
  bucketCapacity: { min: 1, max: 40 },
  bucketRefillRate: { min: 1, max: 25 },
  workerCount: { min: 1, max: 12 },
  workerLatency: { min: 1, max: 15 },
  failureProbability: { min: 0, max: 1 },
  maxAttempts: { min: 1, max: 8 },
  duplicateChance: { min: 0, max: 0.9 },
  breakerThreshold: { min: 1, max: 15 },
  recoveryWindowTicks: { min: 1, max: 25 },
} as const;

export const DEFAULT_CONFIG: SimulationConfig = {
  seed: 42,
  arrivalRate: 2,
  queueCapacity: 12,
  bucketCapacity: 6,
  bucketRefillRate: 3,
  workerCount: 2,
  workerLatency: 1,
  failureProbability: 0.08,
  maxAttempts: 3,
  useBackoff: true,
  idempotencyEnabled: true,
  injectDuplicates: false,
  duplicateChance: 0.3,
  breakerThreshold: 3,
  recoveryWindowTicks: 5,
  downstreamDown: false,
};

const MAX_EVENTS = 40;
const MAX_DLQ_VISIBLE = 25;
const MAX_LATENCY_SAMPLES = 200;

function clampNumber(value: unknown, min: number, max: number, fallback: number, integer = false): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  const bounded = Math.min(Math.max(numeric, min), max);
  return integer ? Math.round(bounded) : bounded;
}

/**
 * Sanitizes and clamps any untrusted/external config object into safe bounds.
 */
export function normalizeConfig(raw: Partial<SimulationConfig> = {}): SimulationConfig {
  return {
    seed: clampNumber(raw.seed, CONFIG_LIMITS.seed.min, CONFIG_LIMITS.seed.max, DEFAULT_CONFIG.seed, true),
    arrivalRate: clampNumber(raw.arrivalRate, CONFIG_LIMITS.arrivalRate.min, CONFIG_LIMITS.arrivalRate.max, DEFAULT_CONFIG.arrivalRate),
    queueCapacity: clampNumber(raw.queueCapacity, CONFIG_LIMITS.queueCapacity.min, CONFIG_LIMITS.queueCapacity.max, DEFAULT_CONFIG.queueCapacity, true),
    bucketCapacity: clampNumber(raw.bucketCapacity, CONFIG_LIMITS.bucketCapacity.min, CONFIG_LIMITS.bucketCapacity.max, DEFAULT_CONFIG.bucketCapacity, true),
    bucketRefillRate: clampNumber(raw.bucketRefillRate, CONFIG_LIMITS.bucketRefillRate.min, CONFIG_LIMITS.bucketRefillRate.max, DEFAULT_CONFIG.bucketRefillRate, true),
    workerCount: clampNumber(raw.workerCount, CONFIG_LIMITS.workerCount.min, CONFIG_LIMITS.workerCount.max, DEFAULT_CONFIG.workerCount, true),
    workerLatency: clampNumber(raw.workerLatency, CONFIG_LIMITS.workerLatency.min, CONFIG_LIMITS.workerLatency.max, DEFAULT_CONFIG.workerLatency, true),
    failureProbability: clampNumber(raw.failureProbability, CONFIG_LIMITS.failureProbability.min, CONFIG_LIMITS.failureProbability.max, DEFAULT_CONFIG.failureProbability),
    maxAttempts: clampNumber(raw.maxAttempts, CONFIG_LIMITS.maxAttempts.min, CONFIG_LIMITS.maxAttempts.max, DEFAULT_CONFIG.maxAttempts, true),
    useBackoff: typeof raw.useBackoff === 'boolean' ? raw.useBackoff : DEFAULT_CONFIG.useBackoff,
    idempotencyEnabled: typeof raw.idempotencyEnabled === 'boolean' ? raw.idempotencyEnabled : DEFAULT_CONFIG.idempotencyEnabled,
    injectDuplicates: typeof raw.injectDuplicates === 'boolean' ? raw.injectDuplicates : DEFAULT_CONFIG.injectDuplicates,
    duplicateChance: clampNumber(raw.duplicateChance, CONFIG_LIMITS.duplicateChance.min, CONFIG_LIMITS.duplicateChance.max, DEFAULT_CONFIG.duplicateChance),
    breakerThreshold: clampNumber(raw.breakerThreshold, CONFIG_LIMITS.breakerThreshold.min, CONFIG_LIMITS.breakerThreshold.max, DEFAULT_CONFIG.breakerThreshold, true),
    recoveryWindowTicks: clampNumber(raw.recoveryWindowTicks, CONFIG_LIMITS.recoveryWindowTicks.min, CONFIG_LIMITS.recoveryWindowTicks.max, DEFAULT_CONFIG.recoveryWindowTicks, true),
    downstreamDown: typeof raw.downstreamDown === 'boolean' ? raw.downstreamDown : DEFAULT_CONFIG.downstreamDown,
  };
}

function computeP95(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[index];
}

export class ResilienceSimulator {
  private config: SimulationConfig;
  private rng: () => number;
  private tick = 0;
  private nextMessageSeq = 1;
  private tokens = 0;
  private queue: SimMessage[] = [];
  private retryPool: SimMessage[] = [];
  private workers: WorkerSlot[] = [];
  private breakerState: BreakerState = 'CLOSED';
  private consecutiveFailures = 0;
  private breakerOpenedAt = 0;
  private halfOpenProbeInFlight = false;
  private processedKeys = new Set<string>();
  private recentKeys: string[] = [];
  private latencySamples: number[] = [];
  private dlq: DlqEntry[] = [];
  private events: SimEvent[] = [];

  private counters = {
    received: 0,
    accepted: 0,
    rejected429: 0,
    discardedQueue: 0,
    duplicatesBlocked: 0,
    duplicatesProcessed: 0,
    processed: 0,
    failedAttempts: 0,
    retries: 0,
    shortCircuited: 0,
    dlqCount: 0,
  };

  constructor(rawConfig: Partial<SimulationConfig> = {}) {
    this.config = normalizeConfig(rawConfig);
    this.rng = createPrng(this.config.seed);
    this.resetState();
  }

  private resetState(): void {
    this.rng = createPrng(this.config.seed);
    this.tick = 0;
    this.nextMessageSeq = 1;
    this.tokens = this.config.bucketCapacity;
    this.queue = [];
    this.retryPool = [];
    this.workers = Array.from({ length: this.config.workerCount }, () => ({
      busyUntil: 0,
      message: null,
    }));
    this.breakerState = 'CLOSED';
    this.consecutiveFailures = 0;
    this.breakerOpenedAt = 0;
    this.halfOpenProbeInFlight = false;
    this.processedKeys.clear();
    this.recentKeys = [];
    this.latencySamples = [];
    this.dlq = [];
    this.events = [];
    this.counters = {
      received: 0,
      accepted: 0,
      rejected429: 0,
      discardedQueue: 0,
      duplicatesBlocked: 0,
      duplicatesProcessed: 0,
      processed: 0,
      failedAttempts: 0,
      retries: 0,
      shortCircuited: 0,
      dlqCount: 0,
    };
  }

  reset(nextConfig?: Partial<SimulationConfig>): void {
    if (nextConfig) {
      this.config = normalizeConfig(nextConfig);
    }
    this.resetState();
  }

  updateLiveConfig(partial: Partial<SimulationConfig>): void {
    const merged = normalizeConfig({ ...this.config, ...partial });
    this.config = merged;
    this.tokens = Math.min(this.tokens, this.config.bucketCapacity);

    while (this.workers.length < this.config.workerCount) {
      this.workers.push({ busyUntil: 0, message: null });
    }
    if (this.workers.length > this.config.workerCount) {
      this.workers.length = this.config.workerCount;
    }
  }

  setDownstreamDown(down: boolean): void {
    const next = Boolean(down);
    if (this.config.downstreamDown !== next) {
      this.config.downstreamDown = next;
      this.pushEvent(
        next ? 'error' : 'info',
        next
          ? 'Servicio downstream marcado como caído.'
          : 'Servicio downstream restaurado.'
      );
    }
  }

  getConfig(): SimulationConfig {
    return { ...this.config };
  }

  private pushEvent(level: SimEvent['level'], message: string): void {
    this.events.unshift({ tick: this.tick, level, message });
    if (this.events.length > MAX_EVENTS) {
      this.events.length = MAX_EVENTS;
    }
  }

  private enqueueMessage(msg: SimMessage): boolean {
    if (this.queue.length >= this.config.queueCapacity) {
      this.counters.discardedQueue += 1;
      this.pushEvent('warn', `Cola llena (${this.config.queueCapacity}): mensaje ${msg.id} descartado.`);
      return false;
    }
    this.queue.push(msg);
    return true;
  }

  private scheduleRetry(msg: SimMessage, reason: string): void {
    if (msg.attempts >= this.config.maxAttempts) {
      this.counters.dlqCount += 1;
      this.dlq.unshift({
        id: msg.id,
        idempotencyKey: msg.idempotencyKey,
        attempts: msg.attempts,
        failedAtTick: this.tick,
        cause: 'max_attempts_exceeded',
      });
      if (this.dlq.length > MAX_DLQ_VISIBLE) {
        this.dlq.length = MAX_DLQ_VISIBLE;
      }
      this.pushEvent('error', `${msg.id} enviado a DLQ tras ${msg.attempts} intentos (${reason}).`);
      return;
    }

    this.counters.retries += 1;
    let delay = 1;
    if (this.config.useBackoff) {
      const base = Math.min(8, Math.pow(2, msg.attempts - 1));
      const jitter = Math.floor(this.rng() * (base + 1));
      delay = base + jitter;
    }

    msg.nextTryAt = this.tick + delay;
    this.retryPool.push(msg);
    this.pushEvent(
      'warn',
      `Reintento #${msg.attempts} para ${msg.id} en +${delay} tick(s) (${reason}).`
    );
  }

  private recordFailure(msg: SimMessage, reason: string): void {
    this.counters.failedAttempts += 1;

    if (this.breakerState === 'HALF_OPEN') {
      this.halfOpenProbeInFlight = false;
      this.breakerState = 'OPEN';
      this.breakerOpenedAt = this.tick;
      this.pushEvent('error', 'Sonda HALF_OPEN falló: Circuit Breaker regresa a OPEN.');
    } else if (this.breakerState === 'CLOSED') {
      this.consecutiveFailures += 1;
      if (this.consecutiveFailures >= this.config.breakerThreshold) {
        this.breakerState = 'OPEN';
        this.breakerOpenedAt = this.tick;
        this.pushEvent(
          'error',
          `Circuit Breaker pasó a OPEN tras ${this.consecutiveFailures} fallos consecutivos.`
        );
      }
    }

    this.scheduleRetry(msg, reason);
  }

  private recordSuccess(msg: SimMessage): void {
    this.counters.processed += 1;
    if (msg.isDuplicate && !this.config.idempotencyEnabled) {
      this.counters.duplicatesProcessed += 1;
    }

    const totalLatency = Math.max(1, this.tick - msg.createdAt);
    this.latencySamples.push(totalLatency);
    if (this.latencySamples.length > MAX_LATENCY_SAMPLES) {
      this.latencySamples.shift();
    }

    if (this.breakerState === 'HALF_OPEN') {
      this.halfOpenProbeInFlight = false;
      this.breakerState = 'CLOSED';
      this.consecutiveFailures = 0;
      this.pushEvent('info', 'Sonda HALF_OPEN exitosa: Circuit Breaker vuelve a CLOSED.');
    } else if (this.breakerState === 'CLOSED') {
      this.consecutiveFailures = 0;
    }
  }

  private sampleArrivals(): number {
    const whole = Math.floor(this.config.arrivalRate);
    const fractional = this.config.arrivalRate - whole;
    return whole + (this.rng() < fractional ? 1 : 0);
  }

  /**
   * Advances the simulation by exactly one discrete tick.
   */
  step(): SimulationMetrics {
    this.tick += 1;

    // 1. Refill token bucket
    this.tokens = Math.min(
      this.config.bucketCapacity,
      this.tokens + this.config.bucketRefillRate
    );

    // 2. Finish active worker tasks due on this tick
    for (const worker of this.workers) {
      if (worker.message && worker.busyUntil <= this.tick) {
        const finished = worker.message;
        worker.message = null;

        const failed =
          this.config.downstreamDown || this.rng() < this.config.failureProbability;

        if (failed) {
          this.recordFailure(
            finished,
            this.config.downstreamDown ? 'downstream_down' : 'downstream_error'
          );
        } else {
          this.recordSuccess(finished);
        }
      }
    }

    // 3. Re-enqueue due retries back into bounded queue
    const remainingRetries: SimMessage[] = [];
    for (const retryMsg of this.retryPool) {
      if (retryMsg.nextTryAt <= this.tick) {
        this.enqueueMessage(retryMsg);
      } else {
        remainingRetries.push(retryMsg);
      }
    }
    this.retryPool = remainingRetries;

    // 4. Transition OPEN breaker to HALF_OPEN after recovery window
    if (
      this.breakerState === 'OPEN' &&
      this.tick >= this.breakerOpenedAt + this.config.recoveryWindowTicks
    ) {
      this.breakerState = 'HALF_OPEN';
      this.halfOpenProbeInFlight = false;
      this.pushEvent('info', 'Ventana cumplida: Circuit Breaker pasa a HALF_OPEN para sonda.');
    }

    // 5. Generate new arrivals (with optional duplicate keys)
    const arrivals = this.sampleArrivals();
    this.counters.received += arrivals;

    for (let i = 0; i < arrivals; i += 1) {
      const seq = this.nextMessageSeq++;
      const msgId = `req-${seq}`;
      const isDuplicate =
        this.config.injectDuplicates &&
        this.recentKeys.length > 0 &&
        this.rng() < this.config.duplicateChance;

      const idempotencyKey = isDuplicate
        ? this.recentKeys[Math.floor(this.rng() * this.recentKeys.length)]
        : `key-${seq}`;

      if (!isDuplicate) {
        this.recentKeys.push(idempotencyKey);
        if (this.recentKeys.length > 40) {
          this.recentKeys.shift();
        }
      }

      // Rate limiter check (Token Bucket)
      if (this.tokens <= 0) {
        this.counters.rejected429 += 1;
        this.pushEvent('warn', `${msgId} rechazado por Rate Limiter (429).`);
        continue;
      }

      this.tokens -= 1;
      this.counters.accepted += 1;

      // Idempotency deduplication check
      if (this.processedKeys.has(idempotencyKey) && this.config.idempotencyEnabled) {
        this.counters.duplicatesBlocked += 1;
        this.pushEvent('info', `${msgId} bloqueado por idempotencia (${idempotencyKey}).`);
        continue;
      }
      this.processedKeys.add(idempotencyKey);

      this.enqueueMessage({
        id: msgId,
        idempotencyKey,
        createdAt: this.tick,
        attempts: 0,
        nextTryAt: this.tick,
        isDuplicate,
      });
    }

    // 6. Dispatch queued messages to idle workers honoring Circuit Breaker
    for (const worker of this.workers) {
      if (worker.message || this.queue.length === 0) {
        continue;
      }

      if (this.breakerState === 'OPEN') {
        const msg = this.queue.shift()!;
        msg.attempts += 1;
        this.counters.shortCircuited += 1;
        this.scheduleRetry(msg, 'circuit_open');
        continue;
      }

      if (this.breakerState === 'HALF_OPEN' && this.halfOpenProbeInFlight) {
        break;
      }

      const msg = this.queue.shift()!;
      msg.attempts += 1;
      worker.message = msg;
      worker.busyUntil = this.tick + this.config.workerLatency;

      if (this.breakerState === 'HALF_OPEN') {
        this.halfOpenProbeInFlight = true;
      }
    }

    return this.getMetrics();
  }

  getMetrics(): SimulationMetrics {
    const busyWorkers = this.workers.filter((w) => w.message !== null).length;
    return {
      tick: this.tick,
      tokensAvailable: this.tokens,
      queueDepth: this.queue.length,
      retryWaiting: this.retryPool.length,
      busyWorkers,
      received: this.counters.received,
      accepted: this.counters.accepted,
      rejected429: this.counters.rejected429,
      discardedQueue: this.counters.discardedQueue,
      duplicatesBlocked: this.counters.duplicatesBlocked,
      duplicatesProcessed: this.counters.duplicatesProcessed,
      processed: this.counters.processed,
      failedAttempts: this.counters.failedAttempts,
      retries: this.counters.retries,
      shortCircuited: this.counters.shortCircuited,
      dlqCount: this.counters.dlqCount,
      p95Latency: computeP95(this.latencySamples),
      breakerState: this.breakerState,
    };
  }

  getNodeStates(): NodeStatus[] {
    const metrics = this.getMetrics();
    const queueRatio = metrics.queueDepth / this.config.queueCapacity;

    return [
      {
        id: 'client',
        name: 'Cliente',
        state: 'ok',
        label: 'Activo',
        detail: `${this.config.arrivalRate} req/tick`,
      },
      {
        id: 'rate-limiter',
        name: 'Rate Limiter',
        state: metrics.tokensAvailable > 0 ? 'ok' : 'degraded',
        label: metrics.tokensAvailable > 0 ? 'Permitiendo' : 'Limitando',
        detail: `${metrics.tokensAvailable}/${this.config.bucketCapacity} tokens`,
      },
      {
        id: 'queue',
        name: 'Cola acotada',
        state:
          queueRatio >= 0.9 ? 'down' : queueRatio >= 0.6 ? 'degraded' : 'ok',
        label:
          queueRatio >= 0.9
            ? 'Saturada'
            : queueRatio >= 0.6
              ? 'Alta carga'
              : 'Estable',
        detail: `${metrics.queueDepth}/${this.config.queueCapacity} en cola`,
      },
      {
        id: 'workers',
        name: 'Workers',
        state:
          metrics.busyWorkers === this.config.workerCount ? 'degraded' : 'ok',
        label: `${metrics.busyWorkers}/${this.config.workerCount} ocupados`,
        detail: `Latencia ${this.config.workerLatency} tick`,
      },
      {
        id: 'circuit-breaker',
        name: 'Circuit Breaker',
        state:
          metrics.breakerState === 'OPEN'
            ? 'down'
            : metrics.breakerState === 'HALF_OPEN'
              ? 'degraded'
              : 'ok',
        label: metrics.breakerState,
        detail: `Umbral ${this.config.breakerThreshold} fallos`,
      },
      {
        id: 'downstream',
        name: 'Downstream',
        state: this.config.downstreamDown
          ? 'down'
          : this.config.failureProbability >= 0.4
            ? 'degraded'
            : 'ok',
        label: this.config.downstreamDown ? 'Caído' : 'Operativo',
        detail: `${Math.round(this.config.failureProbability * 100)}% fallo`,
      },
      {
        id: 'dlq',
        name: 'DLQ',
        state: metrics.dlqCount > 0 ? 'degraded' : 'ok',
        label: metrics.dlqCount > 0 ? `${metrics.dlqCount} en DLQ` : 'Vacía',
        detail: `Max ${this.config.maxAttempts} intentos`,
      },
    ];
  }

  getEvents(): SimEvent[] {
    return [...this.events];
  }

  getDlqEntries(): DlqEntry[] {
    return [...this.dlq];
  }
}
