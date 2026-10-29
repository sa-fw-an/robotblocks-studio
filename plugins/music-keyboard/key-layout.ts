import type { ToolKey } from './tool-keys';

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
// v3's computer keys: the middle row plays the white keys shown, in order, and the row above plays the black key
// just after each white key. By the key's place, not its letter, so every keyboard layout plays like a piano.
const WHITE_CODES = [
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyG',
  'KeyH',
  'KeyJ',
  'KeyK',
  'KeyL',
  'Semicolon',
];
const BLACK_CODES = ['KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'];

/** The piano key this many semitones above C0, black where a piano has a black key. */
export function pianoKeyOf(semitone: number): PianoKey {
  return { semitone, isBlack: BLACK_STEPS.includes(semitone % SEMITONES_PER_OCTAVE) };
}

/** Every key from C of `octave` up two octaves, in order. */
export function listKeys(octave: number): PianoKey[] {
  const first = octave * SEMITONES_PER_OCTAVE;
  return Array.from({ length: OCTAVES_SHOWN * SEMITONES_PER_OCTAVE }, (_unused, index) =>
    pianoKeyOf(first + index),
  );
}

/** The piano keys to show: the tool block's own, moved by the octave buttons (v3 shiftOctave), or two octaves from C of `octave` when its mouth holds no keys. */
export function showPianoKeys(setupKeys: readonly ToolKey[], octave: number): PianoKey[] {
  if (setupKeys.length === 0) return listKeys(octave);
  const shift = (octave - FIRST_OCTAVE) * SEMITONES_PER_OCTAVE;
  return setupKeys.flatMap((key) =>
    key.kind === 'pitch' ? [pianoKeyOf(key.semitone + shift)] : [],
  );
}

// A black key is named as the sharp of the white key below it, like do♯.
function nameOfStep(step: number, whiteNames: readonly string[], sharp: string): string {
  const isBlack = BLACK_STEPS.includes(step);
  const blackKeysBelow = BLACK_STEPS.filter((black) => black < step).length;
  const whiteName = whiteNames[step - blackKeysBelow - (isBlack ? 1 : 0)] ?? '';
  return isBlack ? `${whiteName}${sharp}` : whiteName;
}

// Semitones above do for each white key, and what each sign after a name adds.
const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11];
const ACCIDENTAL_STEPS: Record<string, number> = { '#': 1, '♯': 1, b: -1, '♭': -1 };

// Solfège first, so `do` is do and not the letter D. Fixed do, as music names pitches (11 §5.5).
function findWhiteName(lowerName: string): { whiteIndex: number; length: number } | undefined {
  for (const names of [WHITE_WORDS, WHITE_LETTERS]) {
    const whiteIndex = names.findIndex((name) => lowerName.startsWith(name.toLowerCase()));
    if (whiteIndex !== -1) return { whiteIndex, length: names[whiteIndex]?.length ?? 0 };
  }
  return undefined;
}

/** Semitones above C0 for a pitch as a pitch slot saves it, like `sol` or `F#` in octave 4; undefined for a name it can't read. */
export function semitoneOfPitchName(name: string, octave: number): number | undefined {
  const lowerName = name.trim().toLowerCase();
  const white = findWhiteName(lowerName);
  if (white === undefined) return undefined;
  let semitone = octave * SEMITONES_PER_OCTAVE + (WHITE_STEPS[white.whiteIndex] ?? 0);
  for (const sign of lowerName.slice(white.length)) {
    const change = ACCIDENTAL_STEPS[sign];
    if (change === undefined) return undefined;
    semitone += change;
  }
  return semitone;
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

/** The key a computer key plays among the keys shown, by its `KeyboardEvent.code`; undefined for other keys. */
export function semitoneOfComputerKey(code: string, keys: readonly PianoKey[]): number | undefined {
  let whitesBefore = 0;
  for (const key of keys) {
    const keyCode = key.isBlack ? BLACK_CODES[whitesBefore - 1] : WHITE_CODES[whitesBefore];
    if (keyCode === code) return key.semitone;
    if (!key.isBlack) whitesBefore += 1;
  }
  return undefined;
}
