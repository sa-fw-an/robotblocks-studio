import { pitchFromSemitone } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { LETTERS, pitchNameToText, readPitchName } from './pitch-names';
import { withinOctave } from './scales';

// v3's staff: each line or space is 12.5 stage units, an octave 87.5, with C4 at 0 (v3 YSTAFFNOTEHEIGHT).
const STAFF_STEP_HEIGHT = 12.5;
const STAFF_OCTAVE_HEIGHT = 87.5;
const STAFF_OCTAVE = 4;
// v3 spreads the 12 pitch classes over its 0–100 colours, and the octaves over its shades (v3 getPitchInfo).
const COLOR_PER_SEMITONE = 8.33;
const SHADE_PER_OCTAVE = 12.5;

/** What the `pitch-as` block can give that v3's pitch converter gives too, besides the full name, hertz and pitch number. */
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
function scaleDegree(semitone: number, tuning: Tuning): { degree: number; sharp: string } {
  const fromTonic = withinOctave(semitone - tuning.scale.tonic);
  const index = tuning.scale.offsets.findLastIndex((offset) => offset <= fromTonic);
  return { degree: index + 1, sharp: tuning.scale.offsets[index] === fromTonic ? '' : '♯' };
}

/** One fact about a pitch, given as v3's pitch converter gives it. Undefined for a name that isn't one of `PITCH_FACTS`. */
export function pitchFact(
  fact: string,
  semitone: number,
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
    'scalar-class': () => scaleDegree(semitone, tuning).degree,
    'scale-degree': () => {
      const { degree, sharp } = scaleDegree(semitone, tuning);
      return `${String(degree)}${sharp}`;
    },
    'nth-degree': () => tuning.scale.offsets.indexOf(withinOctave(semitone - tuning.scale.tonic)),
    'staff-y': () =>
      LETTERS.indexOf(letterBase) * STAFF_STEP_HEIGHT +
      (letter.octave - STAFF_OCTAVE) * STAFF_OCTAVE_HEIGHT,
    'pitch-to-color': () => withinOctave(semitone) * COLOR_PER_SEMITONE,
    'pitch-to-shade': () => letter.octave * SHADE_PER_OCTAVE,
  };
  return facts[fact]?.();
}
