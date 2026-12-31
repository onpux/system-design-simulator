/**
 * Deterministic 32-bit PRNG (Mulberry32).
 * Guarantees identical simulation runs for the same numeric seed.
 */
export function createPrng(seed: number): () => number {
  let state = (Math.floor(Number.isFinite(seed) ? seed : 42) >>> 0);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
