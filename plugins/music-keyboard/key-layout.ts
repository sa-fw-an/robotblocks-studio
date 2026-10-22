/** One key of the on-screen keyboard: its pitch as semitones above C0, and whether it is a black key. */
export type PianoKey = { semitone: number; isBlack: boolean };

const SEMITONES_PER_OCTAVE = 12;
const BLACK_STEPS = [1, 3, 6, 8, 10];
// The keyboard shows two octaves, like a small keyboard; the octave buttons move it (v3 shiftOctave).
const OCTAVES_SHOWN = 2;
export const LOWEST_OCTAVE = 1;
export const HIGHEST_OCTAVE = 7;
export const FIRST_OCTAVE = 4;
// The words on each white key, in solfège like the app's default pitch names; the blocks get letters.
const WHITE_WORDS = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'];
const WHITE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// v3's computer keys: the middle row plays white keys, the row above the black keys between them.
// By the key's place, not its letter, so every keyboard layout plays like a piano.
const COMPUTER_KEYS: Record<string, number> = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
};

/** Every key from C of `octave` up two octaves, in order. */
export function listKeys(octave: number): PianoKey[] {
  const first = octave * SEMITONES_PER_OCTAVE;
  return Array.from({ length: OCTAVES_SHOWN * SEMITONES_PER_OCTAVE }, (_unused, index) => ({
    semitone: first + index,
    isBlack: BLACK_STEPS.includes(index % SEMITONES_PER_OCTAVE),
  }));
}

// A black key is named as the sharp of the white key below it, like do♯.
function nameOfStep(step: number, whiteNames: readonly string[], sharp: string): string {
  const isBlack = BLACK_STEPS.includes(step);
  const blackKeysBelow = BLACK_STEPS.filter((black) => black < step).length;
  const whiteName = whiteNames[step - blackKeysBelow - (isBlack ? 1 : 0)] ?? '';
  return isBlack ? `${whiteName}${sharp}` : whiteName;
}

/** The words for a key, like `sol♯ 4`. */
export function keyWords(semitone: number): string {
  const octave = Math.floor(semitone / SEMITONES_PER_OCTAVE);
  return `${nameOfStep(semitone % SEMITONES_PER_OCTAVE, WHITE_WORDS, '♯')} ${String(octave)}`;
}

/** The pitch a block saves for a key, in letters: with movable do on, solfège would follow the key (07 §8). */
export function keyPitch(semitone: number): { name: string; octave: number } {
  const name = nameOfStep(semitone % SEMITONES_PER_OCTAVE, WHITE_LETTERS, '#');
  return { name, octave: Math.floor(semitone / SEMITONES_PER_OCTAVE) };
}

/** The key a computer key plays, by its `KeyboardEvent.code`, from C of the lowest octave shown; undefined for other keys. */
export function semitoneOfComputerKey(code: string, octave: number): number | undefined {
  const step = COMPUTER_KEYS[code];
  return step === undefined ? undefined : octave * SEMITONES_PER_OCTAVE + step;
}
