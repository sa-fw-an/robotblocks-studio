const MIXING_STEP = 0x6d2b79f5;
const TWO_TO_THE_32 = 2 ** 32;

// Mulberry32: a tiny seeded random source, so the same seed always gives the same numbers (06 §10).
export function createRandom(seed: number): () => number {
  let position = seed >>> 0;
  return () => {
    position = (position + MIXING_STEP) >>> 0;
    let mixed = Math.imul(position ^ (position >>> 15), position | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / TWO_TO_THE_32;
  };
}
