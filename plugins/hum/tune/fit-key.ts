import type { TuneNote } from './snap-lengths';
import { moveTune } from './tune-edits';

const KEYS_PER_OCTAVE = 12;
// Up or down by at most half an octave reaches every key.
const SHIFTS = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6];
// Most tunes end on their key's first note. That settles which key it is when several fit the same.
const ENDS_ON_TONIC = 0.05;

function placeInOctave(semitone: number): number {
  return semitone % KEYS_PER_OCTAVE;
}

// The share of the tune's time that plays notes of the scale, and a little more when it ends on the first one.
function fitOf(notes: readonly TuneNote[], scale: readonly number[]): number {
  const played = notes.filter(({ semitone }) => semitone !== undefined);
  const places = scale.map(placeInOctave);
  let all = 0;
  let inScale = 0;
  for (const { semitone = 0, sixteenths } of played) {
    all += sixteenths;
    if (places.includes(placeInOctave(semitone))) inScale += sixteenths;
  }
  const isTonicLast = placeInOctave(played.at(-1)?.semitone ?? 0) === places[0];
  return inScale / all + (isTonicLast ? ENDS_ON_TONIC : 0);
}

/** The tune moved up or down, as little as it can be, to where it fits these notes of a scale best. `scale` is in semitones above C0, its first note first. */
export function fitToScale(notes: readonly TuneNote[], scale: readonly number[]): TuneNote[] {
  let best = [...notes];
  let bestFit = fitOf(notes, scale);
  for (const shift of SHIFTS) {
    const moved = moveTune(notes, shift);
    const fit = fitOf(moved, scale);
    if (fit <= bestFit) continue;
    best = moved;
    bestFit = fit;
  }
  return best;
}
