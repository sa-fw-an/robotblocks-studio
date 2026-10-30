import { C4_SEMITONE, pitchFromSemitone } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { LETTERS, NAME_STEPS, readPitchName } from './pitch-names';
import type { PitchName } from './pitch-names';
import { withinOctave } from './scales';

// The order a key signature adds its sharps, and its flats (v3 js/activity/grid-renderer.js).
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];
const HALF_OCTAVE = 6;

/** One sign in a key signature: a sharp or a flat, and its place in the order sharps or flats are added. */
export type KeySign = { isSharp: boolean; order: number };

function nameOf(semitone: number, tuning: Tuning): PitchName {
  const name = pitchFromSemitone(semitone, 'letters', tuning).name;
  return readPitchName(name) ?? { base: name, accidental: 0 };
}

// A seven-note scale uses each letter once, as v3 spells it, so F♯ major has E♯, not F.
function spellScale(tuning: Tuning): PitchName[] {
  const { scale } = tuning;
  const firstLetter = LETTERS.indexOf(readPitchName(tuning.key.tonic)?.base ?? '');
  if (scale.offsets.length !== LETTERS.length || firstLetter === -1) {
    return scale.offsets.map((offset) => nameOf(C4_SEMITONE + scale.tonic + offset, tuning));
  }
  return scale.offsets.map((offset, index) => {
    const letter = (firstLetter + index) % LETTERS.length;
    const fromNatural = scale.tonic + offset - (NAME_STEPS[letter] ?? 0);
    const accidental = withinOctave(fromNatural + HALF_OCTAVE) - HALF_OCTAVE;
    return { base: LETTERS[letter] ?? 'C', accidental };
  });
}

/** The sharps and flats of the key's scale, as v3's staff grids show them: at each place, the sharp, then the flat. */
export function keySigns(tuning: Tuning): KeySign[] {
  const names = spellScale(tuning);
  const has = (letter: string | undefined, accidental: number) =>
    names.some((name) => name.base === letter && name.accidental === accidental);
  const signs: KeySign[] = [];
  SHARP_ORDER.forEach((letter, order) => {
    if (has(letter, 1)) signs.push({ isSharp: true, order });
    if (has(FLAT_ORDER[order], -1)) signs.push({ isSharp: false, order });
  });
  return signs;
}
