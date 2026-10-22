import { LETTERS, NAME_STEPS, readPitchName } from './pitch-names';

/** A key, like `{ tonic: 'G', mode: 'major' }`. */
export type Key = { tonic: string; mode: string };

export const SEMITONES_PER_OCTAVE = 12;

// The keys v3's key lists name, C♭ and the minor keys G♯, D♯ and A♯ too (v3 SHARPPREFERENCE, FLATPREFERENCE).
export const KEY_NAMES = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
  'Cb',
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

/** A key's tonic and the semitones above it of each note of its scale. */
export type Scale = { tonic: number; offsets: readonly number[] };

/** The semitone (from C0) of a scale note, counted from the tonic in octave 0, so 0 is the tonic and 7 is it one octave up in a 7-note scale. */
export function semitoneOfDegree(degree: number, scale: Scale): number {
  const octave = Math.floor(degree / scale.offsets.length);
  const offset = scale.offsets[degree - octave * scale.offsets.length] ?? 0;
  return scale.tonic + octave * SEMITONES_PER_OCTAVE + offset;
}

function isInScale(semitone: number, scale: Scale): boolean {
  return scale.offsets.includes(withinOctave(semitone - scale.tonic));
}

// v3 counts a move from a pitch outside the scale to the scale note next to it as one step (v3 getStepSizeUp).
function nextScaleNote(semitone: number, scale: Scale, direction: number): number {
  let next = semitone + direction;
  while (!isInScale(next, scale)) next += direction;
  return next;
}

/** Moves a pitch (in semitones from C0) by steps of the scale, as v3's scalar step does: from outside the scale, the first step lands on the scale. */
export function stepAlongScale(semitone: number, scale: Scale, steps: number): number {
  const direction = Math.sign(steps);
  let moved = semitone;
  for (let step = 0; step < Math.abs(steps); step++) moved = nextScaleNote(moved, scale, direction);
  return moved;
}

/** Moves a pitch by an interval of scale steps, as v3's scalar interval does: from outside the scale, by the steps from the scale note it reaches first going that way. */
export function intervalInScale(semitone: number, scale: Scale, steps: number): number {
  const direction = Math.sign(steps);
  let anchor = semitone;
  while (direction !== 0 && !isInScale(anchor, scale)) anchor += direction;
  return semitone + stepAlongScale(anchor, scale, steps) - anchor;
}

// v3 caps the walk at 100 steps (v3 scalarDistance).
const MOST_STEPS_COUNTED = 100;

/** How many scale steps it is from one pitch up to another, less than 0 going down, as v3 counts them: walking up from the lower one, a step that passes the higher one counts. */
export function scaleStepsBetween(from: number, to: number, scale: Scale): number {
  if (from === to) return 0;
  const [lower, higher] = from < to ? [from, to] : [to, from];
  let steps = 0;
  for (let place = lower; place < higher && steps < MOST_STEPS_COUNTED; steps++) {
    place = nextScaleNote(place, scale, 1);
  }
  return from < to ? steps : -steps;
}
