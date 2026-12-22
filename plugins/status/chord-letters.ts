import { chordNoteOf, pitchClass } from './chords';
import type { FoundChord } from './chords';
import { rootStepOf } from './roman-numerals';
import type { HarmonyKey } from './roman-numerals';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];
const LETTER_COUNT = 7;
// Each chord note above the root is two letters up: the third, fifth and seventh.
const LETTERS_PER_CHORD_NOTE = 2;
const HALF_OCTAVE = 6;
const SEMITONES_PER_OCTAVE = 12;

/** A pitch in letters, as a pitch slot saves it, like `{ name: 'Bb', octave: 4 }`. */
export type SpelledPitch = { name: string; octave: number };

/** The letter (0 for C to 6 for B) of a note name that starts with one, like `Eb`, or undefined. */
export function letterOf(name: string): number | undefined {
  const letter = LETTERS.indexOf(name.charAt(0).toUpperCase());
  return letter === -1 ? undefined : letter;
}

// A pitch on this letter, with the sharps or flats it needs: Bb for B lowered a semitone.
function spellOnLetter(semitones: number, letter: number): SpelledPitch {
  const natural = NATURAL_PITCH_CLASSES[letter] ?? 0;
  const raised = pitchClass(semitones - natural + HALF_OCTAVE) - HALF_OCTAVE;
  const accidentals = raised > 0 ? '#'.repeat(raised) : 'b'.repeat(-raised);
  // The octave is the letter's own, so B♯3 sounds as C4 and C♭4 as B3.
  const octave = Math.floor((semitones - raised) / SEMITONES_PER_OCTAVE);
  return { name: (LETTERS[letter] ?? '') + accidentals, octave };
}

/** Spells the pitches of a chord in a key, as the function it gives back: the root on the letter of its scale step, each other note on its chord note's letter. */
export function chordNoteSpellings(
  chord: FoundChord,
  key: HarmonyKey,
): (semitones: number) => SpelledPitch {
  const rootLetter = (key.tonicLetter + rootStepOf(chord, key).step) % LETTER_COUNT;
  return (semitones) => {
    const letter = rootLetter + LETTERS_PER_CHORD_NOTE * chordNoteOf(chord, semitones);
    return spellOnLetter(semitones, letter % LETTER_COUNT);
  };
}

/** A chord's root and bass names in letters, like `Bb`, spelled from the key. */
export function chordLetters(chord: FoundChord, key: HarmonyKey): { root: string; bass: string } {
  const spell = chordNoteSpellings(chord, key);
  return { root: spell(chord.root).name, bass: spell(chord.bass).name };
}
