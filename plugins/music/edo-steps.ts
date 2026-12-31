import { fifthsAboveC } from './key-spelling';
import type { Temperament, Tuning } from './pitch-hertz';
import { LETTERS, SOLFEGE, stepOfLetter, writePitchName } from './pitch-names';
import type { PitchName, PitchValue } from './pitch-names';
import { FIFTH_SEMITONES, SEMITONES_PER_OCTAVE } from './scales';

const PURE_FIFTH_IN_OCTAVES = Math.log2(3 / 2);
/** How the name of an equal temperament with other than 12 steps starts, like `equal-19`. */
export const EQUAL_PREFIX = 'equal-';

/** The steps in one octave of an equal temperament like `equal-19`. Undefined for `equal` (12 steps) and every other tuning. */
export function edoStepsPerOctave(temperament: Temperament): number | undefined {
  return temperament.name.startsWith(EQUAL_PREFIX) ? temperament.ratios.length : undefined;
}

// An equal temperament's fifth is its number of steps nearest a pure fifth: 7 of 12, 11 of 19, 18 of 31.
function fifthSteps(stepsPerOctave: number): number {
  return Math.round(stepsPerOctave * PURE_FIFTH_IN_OCTAVES);
}

// Each letter's steps come from fifths, not by hand: in 31 steps C♯ is two steps above C.
/** The steps above C0 of a pitch in an equal temperament, counted by fifths: 19 steps has C♯ 1 and D♭ 2 above C. */
export function edoStepsOf(name: PitchName, octave: number, stepsPerOctave: number): number {
  const fifths = fifthsAboveC(name);
  const semitones = stepOfLetter(name);
  const octavesClimbed = (fifths * FIFTH_SEMITONES - semitones) / SEMITONES_PER_OCTAVE;
  const aboveC = fifths * fifthSteps(stepsPerOctave) - octavesClimbed * stepsPerOctave;
  return octave * stepsPerOctave + aboveC;
}

// Where names share a step, a plain letter wins, then flats (as pitch numbers are spelled in 12 steps), then sharps.
const ACCIDENTALS_IN_ORDER = [0, -1, 1, -2, 2];

function edoNameAt(steps: number, stepsPerOctave: number): { name: PitchName; octave: number } {
  for (const accidental of ACCIDENTALS_IN_ORDER) {
    for (const base of LETTERS) {
      const name = { base, accidental };
      const octave = Math.floor((steps - edoStepsOf(name, 0, stepsPerOctave)) / stepsPerOctave);
      if (edoStepsOf(name, octave, stepsPerOctave) === steps) return { name, octave };
    }
  }
  // The 35 names with up to two signs are 35 fifths in a row, which reach every step of 5, 7, 17, 19 and 31.
  throw new Error(`No pitch name is step ${String(steps)} of ${String(stepsPerOctave)}`);
}

// Movable solfège is worked out in 12 semitones, so with movable do on the name stays a letter.
/** Names a step above C0 of an equal temperament, in fixed solfège or letters: in 19 steps, step 77 is do♯ 4. */
export function edoPitchAt(
  steps: number,
  style: 'solfege' | 'letters',
  tuning: Tuning,
  stepsPerOctave: number,
): PitchValue {
  const { name, octave } = edoNameAt(steps, stepsPerOctave);
  const isSolfegeName = style === 'solfege' && !tuning.isMovableDo;
  const base = isSolfegeName ? (SOLFEGE[LETTERS.indexOf(name.base)] ?? 'do') : name.base;
  return { name: writePitchName({ base, accidental: name.accidental }), octave };
}
