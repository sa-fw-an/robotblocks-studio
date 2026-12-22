import type { WrittenPitch } from './services';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
// Semitones above C for each letter.
const LETTER_STEPS = [0, 2, 4, 5, 7, 9, 11];
const SEMITONES_PER_OCTAVE = 12;
// MIDI key 12 is C0, so key 60, middle C, is C4.
const C0_KEY = 12;
// A pitch slot spells at most a double sharp or a double flat.
const MOST_ACCIDENTALS = 2;
const CENTS_PER_SEMITONE = 100;

/** The key and spelling of a letter, sharps (above 0) or flats (below 0), and octave (C4 is middle C). A quarter tone
 * keeps its part of a semitone as its offset. A triple sharp has no spelling; an unknown letter gives undefined. */
export function writtenPitch(
  letter: string,
  alter: number,
  octave: number,
): WrittenPitch | undefined {
  const index = LETTERS.indexOf(letter.toUpperCase());
  const steps = LETTER_STEPS[index];
  const name = SOLFEGE[index];
  if (steps === undefined || name === undefined) return undefined;
  const signCount = Math.trunc(alter);
  const offset = Math.round((alter - signCount) * CENTS_PER_SEMITONE) / CENTS_PER_SEMITONE;
  const key = C0_KEY + octave * SEMITONES_PER_OCTAVE + steps + signCount + offset;
  const written: WrittenPitch = offset === 0 ? { key } : { key, offset };
  if (Math.abs(signCount) > MOST_ACCIDENTALS) return written;
  const signs = signCount > 0 ? '#'.repeat(signCount) : 'b'.repeat(-signCount);
  return { ...written, pitch: { name: name + signs, octave } };
}
