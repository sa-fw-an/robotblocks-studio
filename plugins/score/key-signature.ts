import type { ScoreKey } from './services';
import { readPitchName } from './spell-pitch';

// How many fifths above C each letter is, and how far each mode's signature sits from its major.
const LETTER_FIFTHS: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
const LETTERS_BY_FIFTHS = 'FCGDAEB';
const MODE_FIFTHS: Record<string, number> = {
  major: 0,
  ionian: 0,
  lydian: 1,
  mixolydian: -1,
  dorian: -2,
  minor: -3,
  aeolian: -3,
  phrygian: -4,
  locrian: -5,
};
const FIFTHS_PER_SHARP = 7;
const MOST_SIGNS = 7;
// Twelve fifths go round the circle back to the same pitch.
const FIFTHS_IN_CIRCLE = 12;
// Music's modes with a minor third but no major one, whose names don't say minor: ethiopian and geez are the
// natural minor, minyo the minor pentatonic. They are written in their minor key, as music spells them.
const MINOR_MODES_NAMED_OTHERWISE = [
  'ethiopian',
  'geez',
  'minyo',
  'hungarian',
  'algerian',
  'diminished',
];

// The tonic that sits this many fifths above C: 8 is G sharp, -4 is A flat.
function tonicAtFifths(tonicFifths: number): ScoreKey['tonic'] {
  const fromF = tonicFifths + 1;
  const letterIndex = ((fromF % FIFTHS_PER_SHARP) + FIFTHS_PER_SHARP) % FIFTHS_PER_SHARP;
  return {
    step: LETTERS_BY_FIFTHS[letterIndex] ?? 'C',
    alter: Math.floor(fromF / FIFTHS_PER_SHARP),
  };
}

// The nine modes above have a name in every sheet music format; any other is written as minor or major.
function writtenMode(mode: string): string {
  if (MODE_FIFTHS[mode] !== undefined) return mode;
  const isMinor = mode.includes('minor') || MINOR_MODES_NAMED_OTHERWISE.includes(mode);
  return isMinor ? 'minor' : 'major';
}

/** The key signature of a key, like `Bb` and `major`. A mode sheet music has no name for is written as its major or minor key. */
export function keySignature(tonicName: string, modeName: string): ScoreKey {
  const tonic = readPitchName(`${tonicName} 4`) ?? { step: 'C', alter: 0, octave: 4 };
  const mode = writtenMode(modeName);
  const modeFifths = MODE_FIFTHS[mode] ?? 0;
  const tonicFifths = (LETTER_FIFTHS[tonic.step] ?? 0) + FIFTHS_PER_SHARP * tonic.alter;
  const fifths = tonicFifths + modeFifths;
  if (Math.abs(fifths) <= MOST_SIGNS) {
    return { tonic: { step: tonic.step, alter: tonic.alter }, mode, fifths };
  }
  // Past seven signs, write the key that sounds the same: A flat major for G sharp major.
  const turn = FIFTHS_IN_CIRCLE * Math.sign(fifths);
  return { tonic: tonicAtFifths(tonicFifths - turn), mode, fifths: fifths - turn };
}
