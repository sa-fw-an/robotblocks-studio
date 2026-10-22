import { LETTERS, NAME_STEPS, readPitchName } from './pitch-names';

/** A key, like `{ tonic: 'G', mode: 'major' }`. */
export type Key = { tonic: string; mode: string };

export const SEMITONES_PER_OCTAVE = 12;

// The semitone steps between the notes of each mode, starting from its tonic.
const MODE_STEPS: Record<string, readonly number[]> = {
  major: [2, 2, 1, 2, 2, 2, 1],
  minor: [2, 1, 2, 2, 1, 2, 2],
  dorian: [2, 1, 2, 2, 2, 1, 2],
  phrygian: [1, 2, 2, 2, 1, 2, 2],
  lydian: [2, 2, 2, 1, 2, 2, 1],
  mixolydian: [2, 2, 1, 2, 2, 1, 2],
  locrian: [1, 2, 2, 1, 2, 2, 2],
};

export const MODE_NAMES = Object.keys(MODE_STEPS);

// How far each mode's tonic sits above the tonic of the major key with the same notes: D dorian is C major.
const SEMITONES_ABOVE_RELATIVE_MAJOR: Record<string, number> = {
  major: 0,
  dorian: 2,
  phrygian: 4,
  lydian: 5,
  mixolydian: 7,
  minor: 9,
  locrian: 11,
};

// The major keys written with flats, F, Bb, Eb, Ab and Db, as semitones above C.
const FLAT_MAJOR_KEYS = [5, 10, 3, 8, 1];
export const KEY_NAMES = [
  'C',
  'C#',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];

/** Keeps a semitone count inside one octave, 0 to 11, for negative numbers too. */
export function withinOctave(semitones: number): number {
  return ((semitones % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
}

/** Semitones from C up to the key's tonic, 0 to 11. */
export function tonicStep(key: Key): number {
  const name = readPitchName(key.tonic);
  if (name === undefined) return 0;
  return withinOctave((NAME_STEPS[LETTERS.indexOf(name.base)] ?? 0) + name.accidental);
}

/** Whether the key signature of the tonic and mode has flats, like D minor (one flat), so pitches are spelled with flats. */
export function usesFlats(key: Key): boolean {
  const tonic = readPitchName(key.tonic);
  if (tonic !== undefined && tonic.accidental !== 0) return tonic.accidental < 0;
  const relativeMajor = withinOctave(
    tonicStep(key) - (SEMITONES_ABOVE_RELATIVE_MAJOR[key.mode] ?? 0),
  );
  return FLAT_MAJOR_KEYS.includes(relativeMajor);
}

// Semitones above the tonic of each note of the mode, like 0, 2, 4, 5, 7, 9, 11 for major.
function modeOffsets(mode: string): number[] {
  const steps = MODE_STEPS[mode] ?? MODE_STEPS.major ?? [];
  const offsets = [0];
  for (const step of steps.slice(0, -1)) offsets.push((offsets.at(-1) ?? 0) + step);
  return offsets;
}

// A pitch outside the scale keeps its distance from the scale note just below it, as in v3.
/** Moves a pitch (in semitones from C0) by steps of the key's scale, skipping notes outside it. */
export function stepInScale(semitone: number, key: Key, steps: number): number {
  const offsets = modeOffsets(key.mode);
  const fromTonic = semitone - tonicStep(key);
  const octave = Math.floor(fromTonic / SEMITONES_PER_OCTAVE);
  const withinScale = withinOctave(fromTonic);
  const degree = offsets.findLastIndex((offset) => offset <= withinScale);
  const leftOver = withinScale - (offsets[degree] ?? 0);
  const target = degree + steps;
  const targetOctave = octave + Math.floor(target / offsets.length);
  const targetDegree = ((target % offsets.length) + offsets.length) % offsets.length;
  const targetOffset = offsets[targetDegree] ?? 0;
  return tonicStep(key) + targetOctave * SEMITONES_PER_OCTAVE + targetOffset + leftOver;
}
