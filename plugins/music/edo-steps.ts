import { fifthsAboveC } from './key-spelling';
import { LETTERS, NAME_STEPS } from './pitch-names';
import type { PitchName } from './pitch-names';

const SEMITONES_PER_OCTAVE = 12;
const FIFTH_SEMITONES = 7;
const PURE_FIFTH_IN_OCTAVES = Math.log2(3 / 2);

// An equal temperament's fifth is its number of steps nearest a pure fifth: 7 of 12, 11 of 19, 18 of 31.
function fifthSteps(stepsPerOctave: number): number {
  return Math.round(stepsPerOctave * PURE_FIFTH_IN_OCTAVES);
}

// v3 shared out each letter's steps by hand, so 31 steps had C♯ one step above C; by fifths it is two.
/** The steps above C0 of a pitch in an equal temperament, counted by fifths: 19 steps has C♯ 1 and D♭ 2 above C. */
export function edoStepsOf(name: PitchName, octave: number, stepsPerOctave: number): number {
  const fifths = fifthsAboveC(name);
  const semitones = (NAME_STEPS[LETTERS.indexOf(name.base)] ?? 0) + name.accidental;
  const octavesClimbed = (fifths * FIFTH_SEMITONES - semitones) / SEMITONES_PER_OCTAVE;
  const aboveC = fifths * fifthSteps(stepsPerOctave) - octavesClimbed * stepsPerOctave;
  return octave * stepsPerOctave + aboveC;
}
