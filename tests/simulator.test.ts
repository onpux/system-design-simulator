import assert from 'node:assert/strict';
import test from 'node:test';
import { ResilienceSimulator, normalizeConfig, CONFIG_LIMITS } from '../src/engine/simulator.ts';

test('1. determinismo: misma semilla y configuración producen métricas idénticas', () => {
  const cfg = {
    seed: 1337,
    arrivalRate: 6,
    queueCapacity: 10,
    bucketCapacity: 6,
    bucketRefillRate: 3,
    workerCount: 2,
    workerLatency: 2,
    failureProbability: 0.25,
    maxAttempts: 3,
    useBackoff: true,
    idempotencyEnabled: true,
    injectDuplicates: true,
    duplicateChance: 0.35,
  };

  const a = new ResilienceSimulator(cfg);
  const b = new ResilienceSimulator(cfg);

  for (let i = 0; i < 30; i += 1) {
    a.step();
    b.step();
  }

  assert.deepEqual(a.getMetrics(), b.getMetrics());
  assert.deepEqual(a.getDlqEntries(), b.getDlqEntries());
});

test('2. rate limiter (Token Bucket) rechaza con 429 cuando el tráfico supera la capacidad', () => {
  const sim = new ResilienceSimulator({
    seed: 42,
    arrivalRate: 10,
    bucketCapacity: 3,
    bucketRefillRate: 1,
    queueCapacity: 20,
    failureProbability: 0,
  });

  for (let i = 0; i < 5; i += 1) {
    sim.step();
  }

  const m = sim.getMetrics();
  assert.ok(m.rejected429 > 0, `se esperaba rejected429 > 0, obtenido ${m.rejected429}`);
  assert.equal(m.accepted + m.rejected429, m.received);
});

test('3. cola acotada aplica backpressure y nunca supera queueCapacity', () => {
  const queueCapacity = 4;
  const sim = new ResilienceSimulator({
    seed: 7,
    arrivalRate: 12,
    bucketCapacity: 40,
    bucketRefillRate: 25,
    queueCapacity,
    workerCount: 1,
    workerLatency: 10,
    failureProbability: 0,
  });

  for (let i = 0; i < 10; i += 1) {
    const m = sim.step();
    assert.ok(
      m.queueDepth <= queueCapacity,
      `queueDepth (${m.queueDepth}) excedió queueCapacity (${queueCapacity})`
    );
  }

  const finalMetrics = sim.getMetrics();
  assert.ok(
    finalMetrics.discardedQueue > 0,
    `se esperaba discardedQueue > 0, obtenido ${finalMetrics.discardedQueue}`
  );
});

test('4. circuit breaker recorre CLOSED → OPEN → HALF_OPEN → OPEN y HALF_OPEN → CLOSED', () => {
  const sim = new ResilienceSimulator({
    seed: 19,
    arrivalRate: 2,
    bucketCapacity: 20,
    bucketRefillRate: 10,
    queueCapacity: 20,
    workerCount: 2,
    workerLatency: 1,
    failureProbability: 0,
    breakerThreshold: 2,
    recoveryWindowTicks: 3,
    maxAttempts: 5,
    useBackoff: false,
    downstreamDown: true,
  });

  const seenStates = new Set<string>([sim.getMetrics().breakerState]);
  let reopenedAfterFailedProbe = false;
  let prevState = sim.getMetrics().breakerState;

  // Fase 1: downstream caído → debe abrir y luego fallar la sonda HALF_OPEN → OPEN
  for (let i = 0; i < 12; i += 1) {
    const state = sim.step().breakerState;
    seenStates.add(state);
    if (prevState === 'HALF_OPEN' && state === 'OPEN') {
      reopenedAfterFailedProbe = true;
    }
    prevState = state;
  }

  assert.ok(seenStates.has('CLOSED'));
  assert.ok(seenStates.has('OPEN'));
  assert.ok(seenStates.has('HALF_OPEN'));
  assert.equal(reopenedAfterFailedProbe, true, 'una sonda fallida en HALF_OPEN debe volver a OPEN');

  // Fase 2: restaurar downstream → debe recuperarse a CLOSED tras sonda exitosa
  sim.setDownstreamDown(false);
  let recovered = false;
  for (let i = 0; i < 15; i += 1) {
    const state = sim.step().breakerState;
    if (state === 'CLOSED') {
      recovered = true;
      break;
    }
  }
  assert.equal(recovered, true, 'tras restaurar downstream el breaker debe volver a CLOSED');
});

test('5. reintentos agotados envían a DLQ sin mezclarse con duplicatesBlocked', () => {
  const sim = new ResilienceSimulator({
    seed: 5,
    arrivalRate: 2,
    bucketCapacity: 20,
    bucketRefillRate: 10,
    queueCapacity: 20,
    workerCount: 2,
    workerLatency: 1,
    failureProbability: 1,
    maxAttempts: 2,
    useBackoff: false,
    idempotencyEnabled: true,
    injectDuplicates: true,
    duplicateChance: 0.5,
    breakerThreshold: 15,
  });

  for (let i = 0; i < 20; i += 1) {
    sim.step();
  }

  const m = sim.getMetrics();
  const dlq = sim.getDlqEntries();

  assert.ok(m.dlqCount > 0, 'se esperaba dlqCount > 0');
  assert.ok(dlq.length > 0, 'se esperaban entradas visibles en DLQ');
  for (const entry of dlq) {
    assert.equal(entry.cause, 'max_attempts_exceeded');
    assert.equal(entry.attempts, 2);
  }
  assert.ok(m.duplicatesBlocked >= 0);
});

test('6. idempotencia bloquea duplicados cuando está activa y los procesa cuando está desactivada', () => {
  const base = {
    seed: 101,
    arrivalRate: 4,
    bucketCapacity: 40,
    bucketRefillRate: 20,
    queueCapacity: 40,
    workerCount: 4,
    workerLatency: 1,
    failureProbability: 0,
    injectDuplicates: true,
    duplicateChance: 0.6,
  };

  const withIdemp = new ResilienceSimulator({ ...base, idempotencyEnabled: true });
  const withoutIdemp = new ResilienceSimulator({ ...base, idempotencyEnabled: false });

  for (let i = 0; i < 15; i += 1) {
    withIdemp.step();
    withoutIdemp.step();
  }

  assert.ok(
    withIdemp.getMetrics().duplicatesBlocked > 0,
    'con idempotencia activa deben bloquearse duplicados'
  );
  assert.equal(
    withIdemp.getMetrics().duplicatesProcessed,
    0,
    'con idempotencia activa no deben procesarse duplicados'
  );
  assert.ok(
    withoutIdemp.getMetrics().duplicatesProcessed > 0,
    'sin idempotencia deben procesarse mensajes duplicados'
  );
});

test('7. normalizeConfig sanea entradas hostiles (NaN, Infinity, negativos y extremos)', () => {
  const sanitized = normalizeConfig({
    seed: Number.NaN,
    arrivalRate: Number.POSITIVE_INFINITY,
    queueCapacity: -50,
    bucketCapacity: 1e9,
    bucketRefillRate: -10,
    workerCount: 999,
    workerLatency: 0,
    failureProbability: 5.5,
    maxAttempts: -3,
    duplicateChance: 2,
    breakerThreshold: 0,
    recoveryWindowTicks: Number.NEGATIVE_INFINITY,
  });

  assert.ok(Number.isFinite(sanitized.seed));
  assert.ok(Number.isFinite(sanitized.arrivalRate));
  assert.equal(sanitized.queueCapacity, CONFIG_LIMITS.queueCapacity.min);
  assert.equal(sanitized.bucketCapacity, CONFIG_LIMITS.bucketCapacity.max);
  assert.equal(sanitized.bucketRefillRate, CONFIG_LIMITS.bucketRefillRate.min);
  assert.equal(sanitized.workerCount, CONFIG_LIMITS.workerCount.max);
  assert.equal(sanitized.workerLatency, CONFIG_LIMITS.workerLatency.min);
  assert.equal(sanitized.failureProbability, CONFIG_LIMITS.failureProbability.max);
  assert.equal(sanitized.maxAttempts, CONFIG_LIMITS.maxAttempts.min);
  assert.equal(sanitized.duplicateChance, CONFIG_LIMITS.duplicateChance.max);
  assert.equal(sanitized.breakerThreshold, CONFIG_LIMITS.breakerThreshold.min);
  assert.ok(Number.isFinite(sanitized.recoveryWindowTicks));
});
