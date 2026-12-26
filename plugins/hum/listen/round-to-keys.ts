import { steadyOffset } from './steady-offset';

/** A note before its key is known: its pitch still sits between the piano's keys. */
export type SungNote = { start: number; end: number; pitch: number };

/** A note as it was hummed: when it started and ended, in seconds, and its key in semitones above C0. */
export type HeardNote = { start: number; end: number; semitone: number };

// A singer's tuning moves slowly, so it is measured over this many notes on each side.
const NOTES_AROUND = 6;
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const KEYS_PER_OCTAVE = 12;
// Most tunes stay in one scale. This share of the singing must fit it before it settles any doubt.
const FITS_SCALE = 0.75;
// A pitch further than this from its nearest key could be meant for the key on its other side.
const IN_DOUBT = 0.25;

// The pitches with the singer's own tuning taken off, following it as it sinks or rises.
function takeOffTuning(notes: readonly SungNote[]): number[] {
  const weighed = notes.map(({ start, end, pitch }) => ({ semitone: pitch, weight: end - start }));
  let tuning = 0;
  return notes.map(({ pitch }, index) => {
    const offset = steadyOffset(
      weighed.slice(Math.max(0, index - NOTES_AROUND), index + NOTES_AROUND + 1),
    );
    // Tuning that sinks past half a semitone goes on sinking; it doesn't jump up to the key below.
    tuning = offset + Math.round(tuning - offset);
    return pitch - tuning;
  });
}

function isInScale(key: number, tonic: number): boolean {
  const step = (((key - tonic) % KEYS_PER_OCTAVE) + KEYS_PER_OCTAVE) % KEYS_PER_OCTAVE;
  return MAJOR_SCALE.includes(step);
}

// The tonic of the scale that most of the singing fits, or undefined when no scale fits well.
// A minor tune has the same keys as a major scale, so major ones are enough.
function findTonic(notes: readonly SungNote[], pitches: readonly number[]): number | undefined {
  const lengths = notes.map(({ start, end }) => end - start);
  const shares = Array.from({ length: KEYS_PER_OCTAVE }, (_unused, tonic) =>
    pitches.reduce((sum, pitch, index) => {
      return isInScale(Math.round(pitch), tonic) ? sum + (lengths[index] ?? 0) : sum;
    }, 0),
  );
  const most = Math.max(...shares);
  const all = lengths.reduce((sum, length) => sum + length, 0);
  return most >= all * FITS_SCALE ? shares.indexOf(most) : undefined;
}

function nearestKey(pitch: number, tonic: number | undefined): number {
  const nearest = Math.round(pitch);
  if (tonic === undefined || isInScale(nearest, tonic)) return nearest;
  if (Math.abs(pitch - nearest) < IN_DOUBT) return nearest;
  const other = pitch > nearest ? nearest + 1 : nearest - 1;
  return isInScale(other, tonic) ? other : nearest;
}

/** Each note on a piano key, once the singer's own tuning is taken off. A pitch right between two keys goes to the one in the tune's scale. */
export function roundToKeys(notes: readonly SungNote[]): HeardNote[] {
  const pitches = takeOffTuning(notes);
  const tonic = findTonic(notes, pitches);
  return notes.map(({ start, end }, index) => ({
    start,
    end,
    semitone: nearestKey(pitches[index] ?? 0, tonic),
  }));
}
