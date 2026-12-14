import { pitchClass } from './chords';
import type { FoundChord } from './chords';
import { rootStepOf } from './roman-numerals';
import type { HarmonyKey } from './roman-numerals';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];
const LETTER_COUNT = 7;
// Each chord note above the root is two letters up: the third, fifth and seventh.
const LETTERS_PER_CHORD_NOTE = 2;
const HALF_OCTAVE = 6;

/** The letter (0 for C to 6 for B) of a note name that starts with one, like `Eb`, or undefined. */
export function letterOf(name: string): number | undefined {
  const letter = LETTERS.indexOf(name.charAt(0).toUpperCase());
  return letter === -1 ? undefined : letter;
}

// A pitch name on this letter, with the sharps or flats it needs, as a pitch slot saves it: `Bb` for B lowered a semitone.
function spellOnLetter(semitones: number, letter: number): string {
  const natural = NATURAL_PITCH_CLASSES[letter] ?? 0;
  const raised = pitchClass(semitones - natural + HALF_OCTAVE) - HALF_OCTAVE;
  const accidentals = raised > 0 ? '#'.repeat(raised) : 'b'.repeat(-raised);
  return (LETTERS[letter] ?? '') + accidentals;
}

/** A chord's root and bass names in letters, like `Bb`, spelled from the key: the root on the letter of its scale step, the bass on its chord note's letter. */
export function chordLetters(chord: FoundChord, key: HarmonyKey): { root: string; bass: string } {
  const rootLetter = (key.tonicLetter + rootStepOf(chord, key).step) % LETTER_COUNT;
  const bassLetter = (rootLetter + LETTERS_PER_CHORD_NOTE * chord.inversion) % LETTER_COUNT;
  return {
    root: spellOnLetter(chord.root, rootLetter),
    bass: spellOnLetter(chord.bass, bassLetter),
  };
}
