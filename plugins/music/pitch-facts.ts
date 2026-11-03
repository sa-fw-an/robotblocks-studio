import { pitchFromSemitone } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { LETTERS, NOTES_PER_OCTAVE, pitchNameToText, readPitchName } from './pitch-names';
import { stepsAboveTonic, withinOctave } from './scales';
import { STAFF_STEP_HEIGHT } from './staff-grid';

// The staff has C4 at 0.
const STAFF_OCTAVE_HEIGHT = NOTES_PER_OCTAVE * STAFF_STEP_HEIGHT;
const STAFF_OCTAVE = 4;
// The 12 pitch classes spread over the 0–100 colours, and the octaves over its shades.
const COLOR_PER_SEMITONE = 8.33;
const SHADE_PER_OCTAVE = 12.5;

/** What the `pitch-as` block can give, besides the full name, hertz and pitch number. */
export const PITCH_FACTS = [
  'alphabet',
  'letter-class',
  'solfege-syllable',
  'solfege-class',
  'pitch-class',
  'scalar-class',
  'scale-degree',
  'nth-degree',
  'staff-y',
  'pitch-to-color',
  'pitch-to-shade',
];

function nameText(semitone: number, style: 'letters' | 'solfege', tuning: Tuning): string {
  return pitchNameToText(pitchFromSemitone(semitone, style, tuning).name);
}

// A pitch outside the scale is the degree below it, sharpened, like 4♯ in C major for F♯.
function scaleDegree(place: number, tuning: Tuning): { degree: number; sharp: string } {
  const fromTonic = stepsAboveTonic(place, tuning.scale);
  const index = tuning.scale.offsets.findLastIndex((offset) => offset <= fromTonic);
  return { degree: index + 1, sharp: tuning.scale.offsets[index] === fromTonic ? '' : '♯' };
}

// The scale facts count the pitch's place on the scale, so a mode made in a temperament like `equal-19` counts its own steps.
/** One fact about a pitch, given as a pitch converter gives it. Undefined for a name that isn't one of `PITCH_FACTS`. */
export function pitchFact(
  fact: string,
  semitone: number,
  place: number,
  tuning: Tuning,
): string | number | undefined {
  const letter = pitchFromSemitone(semitone, 'letters', tuning);
  const letterBase = readPitchName(letter.name)?.base ?? 'C';
  const facts: Record<string, () => string | number> = {
    alphabet: () => nameText(semitone, 'letters', tuning),
    'letter-class': () => letterBase,
    'solfege-syllable': () => nameText(semitone, 'solfege', tuning),
    'solfege-class': () =>
      readPitchName(pitchFromSemitone(semitone, 'solfege', tuning).name)?.base ?? 'do',
    'pitch-class': () => withinOctave(semitone),
    'scalar-class': () => scaleDegree(place, tuning).degree,
    'scale-degree': () => {
      const { degree, sharp } = scaleDegree(place, tuning);
      return `${String(degree)}${sharp}`;
    },
    'nth-degree': () => tuning.scale.offsets.indexOf(stepsAboveTonic(place, tuning.scale)),
    'staff-y': () =>
      LETTERS.indexOf(letterBase) * STAFF_STEP_HEIGHT +
      (letter.octave - STAFF_OCTAVE) * STAFF_OCTAVE_HEIGHT,
    'pitch-to-color': () => withinOctave(semitone) * COLOR_PER_SEMITONE,
    'pitch-to-shade': () => letter.octave * SHADE_PER_OCTAVE,
  };
  return facts[fact]?.();
}
