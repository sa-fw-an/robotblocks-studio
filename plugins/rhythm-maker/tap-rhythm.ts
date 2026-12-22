import { makeFraction } from '@rbs/plugin-api';
import type { RulerCell } from './rulers';

/** The smallest lengths a tapped rhythm can be tidied to, by their bottom numbers: 12 is an eighth-note triplet. */
export const SMALLEST_LENGTHS = [4, 8, 12, 16, 32];

const BEATS_PER_WHOLE_NOTE = 4;

// The last hit lasts to the beat nearest to where its tap was let go, so the ruler loops on the beat.
function endStep(lastTap: number, endBeats: number, stepsPerBeat: number): number {
  const beatAfterLastTap = Math.floor(lastTap / stepsPerBeat) + 1;
  return Math.max(beatAfterLastTap, Math.round(endBeats)) * stepsPerBeat;
}

/** The pieces a tapped rhythm makes, from the first counted beat on. The taps, and when the last one was let go, are in beats after it. */
export function cellsFromTaps(
  taps: readonly number[],
  endBeats: number,
  smallestLength: number,
): RulerCell[] {
  const stepsPerBeat = smallestLength / BEATS_PER_WHOLE_NOTE;
  // Rounding each tap, not each gap, keeps small misses from adding up. Two taps in one place are one hit.
  const starts = [...new Set(taps.map((beats) => Math.max(0, Math.round(beats * stepsPerBeat))))];
  const [first, last] = [starts[0], starts.at(-1)];
  if (first === undefined || last === undefined) return [];
  const places = [...starts, endStep(last, endBeats, stepsPerBeat)];
  const hits = starts.map((start, index) => ({
    value: makeFraction((places[index + 1] ?? start) - start, smallestLength),
    isRest: false,
  }));
  if (first === 0) return hits;
  return [{ value: makeFraction(first, smallestLength), isRest: true }, ...hits];
}
