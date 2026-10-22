import { LETTERS, NAME_STEPS, readPitchName } from './pitch-names';

/** A key, like `{ tonic: 'G', mode: 'major' }`. */
export type Key = { tonic: string; mode: string };

export const SEMITONES_PER_OCTAVE = 12;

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

/** A key's tonic and the semitones above it of each note of its scale. */
export type Scale = { tonic: number; offsets: readonly number[] };

// A pitch outside the scale keeps its distance from the scale note just below it, as in v3.
function placeInScale(semitone: number, scale: Scale) {
  const fromTonic = semitone - scale.tonic;
  const octave = Math.floor(fromTonic / SEMITONES_PER_OCTAVE);
  const withinScale = withinOctave(fromTonic);
  const index = scale.offsets.findLastIndex((offset) => offset <= withinScale);
  return {
    degree: octave * scale.offsets.length + index,
    leftOver: withinScale - (scale.offsets[index] ?? 0),
  };
}

/** The semitone (from C0) of a scale note, counted from the tonic in octave 0, so 0 is the tonic and 7 is it one octave up in a 7-note scale. */
export function semitoneOfDegree(degree: number, scale: Scale): number {
  const octave = Math.floor(degree / scale.offsets.length);
  const offset = scale.offsets[degree - octave * scale.offsets.length] ?? 0;
  return scale.tonic + octave * SEMITONES_PER_OCTAVE + offset;
}

/** Moves a pitch (in semitones from C0) by steps of the scale, skipping notes outside it. */
export function stepInScale(semitone: number, scale: Scale, steps: number): number {
  const place = placeInScale(semitone, scale);
  return semitoneOfDegree(place.degree + steps, scale) + place.leftOver;
}

/** How many scale steps it is from one pitch up to another (less than 0 when it goes down). */
export function scaleStepsBetween(from: number, to: number, scale: Scale): number {
  return placeInScale(to, scale).degree - placeInScale(from, scale).degree;
}
