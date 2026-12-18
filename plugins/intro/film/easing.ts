/** Keeps a number between 0 and 1. */
export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** How far through a stretch of time `seconds` is: 0 before `start`, 1 after `start + length`. */
export const progress = (seconds: number, start: number, length: number): number =>
  clamp01((seconds - start) / length);

/** Starts slowly, speeds up, ends slowly. */
export const easeInOut = (amount: number): number =>
  amount < 0.5 ? 4 * amount ** 3 : 1 - (-2 * amount + 2) ** 3 / 2;

/** Starts fast, ends slowly. */
export const easeOut = (amount: number): number => 1 - (1 - amount) ** 3;

/** 0 below `from`, 1 above `to`, and a smooth S-curve between. */
export function smoothstep(from: number, to: number, value: number): number {
  const amount = clamp01((value - from) / (to - from));
  return amount * amount * (3 - 2 * amount);
}
