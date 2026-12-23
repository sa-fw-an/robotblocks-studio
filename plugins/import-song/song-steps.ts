import { fractionToText, greatestCommonDivisor, makeFraction } from '@rbs/plugin-api';
import type { Fraction, ProjectSlotValue } from '@rbs/plugin-api';
import type { ImportedSong } from './services';

function leastCommonMultiple(first: number, second: number): number {
  return (first / greatestCommonDivisor(first, second)) * second;
}

// Real music needs a few million at most. More would no longer be counted exactly.
const MOST_STEPS = 1_000_000_000;

/** The fewest steps a whole note splits into so every time in the song is a whole number of steps:
 * 16 for a song of 1/16 notes, 48 when it has eighth-note triplets (1/12) too. Stops counting once they are too many. */
export function stepsPerWholeNote(song: ImportedSong): number {
  const times = [
    ...song.changes.map((change) => change.at),
    ...song.parts.flatMap((part) => part.notes.flatMap((note) => [note.start, note.length])),
  ];
  return times.reduce(
    (steps, time) => (steps > MOST_STEPS ? steps : leastCommonMultiple(steps, time.bottom)),
    1,
  );
}

/** True when the song's note lengths are so many and so odd that no steps fit them all, as only a broken file's are. */
export function hasTooOddLengths(song: ImportedSong): boolean {
  return stepsPerWholeNote(song) > MOST_STEPS;
}

/** A time in whole notes as a whole number of steps. */
export function toSteps(time: Fraction, perWholeNote: number): number {
  return time.top * (perWholeNote / time.bottom);
}

/** A number of steps as a note value slot saves it: a whole value as a number, any other as text like `3/16`. */
export function noteValueOf(steps: number, perWholeNote: number): ProjectSlotValue {
  const value = makeFraction(steps, perWholeNote);
  return value.bottom === 1 ? value.top : fractionToText(value);
}
