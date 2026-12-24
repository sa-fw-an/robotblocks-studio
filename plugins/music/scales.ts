import { LETTERS, NAME_STEPS, readPitchName } from './pitch-names';

/** A key, like `{ tonic: 'G', mode: 'major' }`. */
export type Key = { tonic: string; mode: string };

export const SEMITONES_PER_OCTAVE = 12;
export const FIFTH_SEMITONES = 7;
// An octave up is twice the hertz.
export const OCTAVE_RATIO = 2;

// The keys people can pick, C♭ and the minor keys G♯, D♯ and A♯ too.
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

/** Keeps a count of steps inside one octave of so many steps, 0 to one less, for negative numbers too. */
export function withinSteps(steps: number, stepsPerOctave: number): number {
  return ((steps % stepsPerOctave) + stepsPerOctave) % stepsPerOctave;
}

/** Semitones from C up to the key's tonic, 0 to 11. */
export function tonicStep(key: Key): number {
  const name = readPitchName(key.tonic);
  if (name === undefined) return 0;
  return withinOctave((NAME_STEPS[LETTERS.indexOf(name.base)] ?? 0) + name.accidental);
}

// A mode made by `define-mode` in a temperament like `equal-19` counts its steps, and the walks here count them too.
/** A key's tonic and the semitones above it of each note of its scale, or steps when the octave has other than 12. */
export type Scale = { tonic: number; offsets: readonly number[]; stepsPerOctave?: number };

/** The steps in the scale's octave when they are not the 12 semitones, like 19 for a mode made in `equal-19`. */
export function edoStepsOfScale(scale: Scale): number | undefined {
  return scale.stepsPerOctave === SEMITONES_PER_OCTAVE ? undefined : scale.stepsPerOctave;
}

function stepsPerOctaveOf(scale: Scale): number {
  return scale.stepsPerOctave ?? SEMITONES_PER_OCTAVE;
}

/** The semitone (from C0) of a scale note, counted from the tonic in octave 0, so 0 is the tonic and 7 is it one octave up in a 7-note scale. */
export function semitoneOfDegree(degree: number, scale: Scale): number {
  const octave = Math.floor(degree / scale.offsets.length);
  const offset = scale.offsets[degree - octave * scale.offsets.length] ?? 0;
  return scale.tonic + octave * stepsPerOctaveOf(scale) + offset;
}

/** How far above the tonic's place in its octave a place sits, in the scale's steps: in C major, G4 is 7. */
export function stepsAboveTonic(place: number, scale: Scale): number {
  return withinSteps(place - scale.tonic, stepsPerOctaveOf(scale));
}

function isInScale(semitone: number, scale: Scale): boolean {
  return scale.offsets.includes(stepsAboveTonic(semitone, scale));
}

// A move from a pitch outside the scale to the scale note next to it counts as one step.
// The walk ends after one octave: adding 1 to a pitch too big to count exactly never reaches the scale.
function nextScaleNote(semitone: number, scale: Scale, direction: number): number {
  for (let step = 1; step <= stepsPerOctaveOf(scale); step++) {
    const next = semitone + direction * step;
    if (isInScale(next, scale)) return next;
  }
  return semitone + direction;
}

// How many scale notes one octave holds, so a long walk can skip whole octaves.
function notesPerOctave(scale: Scale): number {
  const places = scale.offsets.map((offset) => withinSteps(offset, stepsPerOctaveOf(scale)));
  return new Set(places).size;
}

/** Moves a pitch (in semitones from C0) by steps of the scale: from outside the scale, the first step lands on the scale. */
export function stepAlongScale(semitone: number, scale: Scale, steps: number): number {
  if (steps === 0) return semitone;
  const direction = Math.sign(steps);
  // Each whole octave of scale steps moves one octave. At least one step is left to walk,
  // so a pitch outside the scale still lands on it.
  const wholeOctaves = Math.floor((Math.abs(steps) - 1) / notesPerOctave(scale));
  let moved = semitone + direction * wholeOctaves * stepsPerOctaveOf(scale);
  const stepsLeft = ((Math.abs(steps) - 1) % notesPerOctave(scale)) + 1;
  for (let step = 0; step < stepsLeft; step++) moved = nextScaleNote(moved, scale, direction);
  return moved;
}

/** Moves a pitch by an interval of scale steps: from outside the scale, by the steps from the scale note it reaches first going that way. */
export function intervalInScale(semitone: number, scale: Scale, steps: number): number {
  const direction = Math.sign(steps);
  const isOnScale = direction === 0 || isInScale(semitone, scale);
  const anchor = isOnScale ? semitone : nextScaleNote(semitone, scale, direction);
  return semitone + stepAlongScale(anchor, scale, steps) - anchor;
}

/** How many scale steps it is from one pitch up to another, less than 0 going down: walking up from the lower one, a step that passes the higher one counts. */
export function scaleStepsBetween(from: number, to: number, scale: Scale): number {
  if (from === to) return 0;
  const [lower, higher] = from < to ? [from, to] : [to, from];
  // Skip the whole octaves first, keeping more than one octave to walk, so the walk stays short.
  const octaveSize = stepsPerOctaveOf(scale);
  const wholeOctaves = Math.max(0, Math.floor((higher - lower) / octaveSize) - 1);
  let steps = wholeOctaves * notesPerOctave(scale);
  let place = lower + wholeOctaves * octaveSize;
  // Less than two octaves are left, so a pitch too big to move by 1 can't keep the walk going.
  for (let walked = 0; place < higher && walked < 2 * octaveSize; walked++) {
    place = nextScaleNote(place, scale, 1);
    steps += 1;
  }
  return from < to ? steps : -steps;
}
