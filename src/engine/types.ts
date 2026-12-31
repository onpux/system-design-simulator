export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type NodeHealth = 'ok' | 'degraded' | 'down';

export type ScenarioId = 'normal' | 'flash-sale' | 'downstream-outage' | 'retry-storm';

export interface SimulationConfig {
  seed: number;
  arrivalRate: number;
  queueCapacity: number;
  bucketCapacity: number;
  bucketRefillRate: number;
  workerCount: number;
  workerLatency: number;
  failureProbability: number;
  maxAttempts: number;
  useBackoff: boolean;
  idempotencyEnabled: boolean;
  injectDuplicates: boolean;
  duplicateChance: number;
  breakerThreshold: number;
  recoveryWindowTicks: number;
  downstreamDown: boolean;
}

export interface SimulationMetrics {
  tick: number;
  tokensAvailable: number;
  queueDepth: number;
  retryWaiting: number;
  busyWorkers: number;
  received: number;
  accepted: number;
  rejected429: number;
  discardedQueue: number;
  duplicatesBlocked: number;
  duplicatesProcessed: number;
  processed: number;
  failedAttempts: number;
  retries: number;
  shortCircuited: number;
  dlqCount: number;
  p95Latency: number;
  breakerState: BreakerState;
}

export interface NodeStatus {
  id:
    | 'client'
    | 'rate-limiter'
    | 'queue'
    | 'workers'
    | 'circuit-breaker'
    | 'downstream'
    | 'dlq';
  name: string;
  state: NodeHealth;
  label: string;
  detail: string;
}

export interface DlqEntry {
  id: string;
  idempotencyKey: string;
  attempts: number;
  failedAtTick: number;
  cause: 'max_attempts_exceeded';
}

export interface SimEvent {
  tick: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface ScenarioPreset {
  id: ScenarioId;
  name: string;
  summary: string;
  whatToWatch: string;
  config: SimulationConfig;
}
