import type { Sound } from './memory';

const LOWEST_HERTZ = 65.41; // C2
const OCTAVES = 5;

/** How loud the loudest of these sounds is now, 0 to 100. Each falls evenly from its volume to 0 as it ends. */
export function loudnessAt(sounds: readonly Sound[], now: number): number {
  const levels = sounds
    .filter(({ start, end }) => start <= now && now < end)
    .map(({ start, end, volume }) => volume * ((end - now) / (end - start)));
  return Math.max(0, ...levels);
}

/** How high a pitch is, from 0 at C2 or lower to 100 at C7 or higher. Each octave is 20. */
export function heightOf(hertz: number): number {
  const height = (Math.log2(hertz / LOWEST_HERTZ) / OCTAVES) * 100;
  return Math.min(Math.max(height, 0), 100);
}
