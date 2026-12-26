import type { BlockId, ThreadId } from '@rbs/plugin-api';
import type { ThreadWave } from '../sound/services';

// Sound this many decibels under the loudest there is shows as an empty bar.
const QUIETEST_DECIBELS = -48;
// How much of the bar empties in a second, so it falls calmly between notes.
const FALL_A_SECOND = 1.5;

/** How much of the bar a sound fills, 0 to 1, from its loudest sample. The bar follows decibels, as ears do. */
export function levelOf(loudest: number): number {
  if (loudest <= 0) return 0;
  const decibels = 20 * Math.log10(loudest);
  return Math.min(Math.max(1 - decibels / QUIETEST_DECIBELS, 0), 1);
}

/** The bar's next level: up at once with a louder sound, and down a little at a time. */
export function nextLevel(shown: number, heard: number, seconds: number): number {
  return Math.max(heard, shown - FALL_A_SECOND * seconds, 0);
}

function loudestIn(wave: Float32Array): number {
  let loudest = 0;
  for (const sample of wave) loudest = Math.max(loudest, Math.abs(sample));
  return loudest;
}

/** How loud each stack sounds now, 0 to 1: the loudest of the threads that play for it. */
export function levelsByStack(
  waves: readonly ThreadWave[],
  stackOf: (thread: ThreadId) => BlockId | undefined,
): Map<BlockId, number> {
  const levels = new Map<BlockId, number>();
  for (const { thread, wave } of waves) {
    const stack = stackOf(thread);
    if (stack === undefined) continue;
    levels.set(stack, Math.max(levels.get(stack) ?? 0, levelOf(loudestIn(wave))));
  }
  return levels;
}
