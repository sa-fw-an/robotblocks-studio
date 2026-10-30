import { keyFifths } from './key-spelling';
import type { Tuning } from './pitch-hertz';

// A signature has at most 7 sharps (F C G D A E B) or 7 flats (B E A D G C F).
const MOST_SIGNS = 7;

/** One sign in a key signature: a sharp or a flat, and its place in the order sharps or flats are added. */
export type KeySign = { isSharp: boolean; order: number };

/** The key signature the staff grids show: the key's sharps or flats, in the order they are added. */
export function keySigns(tuning: Tuning): KeySign[] {
  const fifths = keyFifths(tuning.key, tuning.scale.offsets);
  const count = Math.min(Math.abs(fifths), MOST_SIGNS);
  return Array.from({ length: count }, (_sign, order) => ({ isSharp: fifths > 0, order }));
}
