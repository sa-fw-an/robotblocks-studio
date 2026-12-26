import type { SongNote } from './song';

/** One key of the piano shown: its semitones above C0, and its place and width in white keys. */
export type PianoKey = { key: number; isBlack: boolean; left: number; width: number };

/** The piano shown: its keys, low to high, and how many white keys wide it is. */
export type Piano = { keys: PianoKey[]; whiteCount: number };

const SEMITONES_PER_OCTAVE = 12;
// The seven white keys of an octave from C, as semitones.
const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_WIDTH = 0.6;
// C and F, and B and E: where the black keys leave a gap, so the piano's edges look whole.
const STARTS = [0, 5];
const ENDS = [4, 11];
// From C to B. Less looks like no piano at all.
const FEWEST_STEPS = 11;
const MIDDLE_C = 48;

// The letters in the row of A play the white keys from C and the row above the black ones, by their place, so every layout plays alike.
const COMPUTER_KEYS: Record<string, number> = {
  ...{ KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8 },
  ...{ KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 },
};

/** The letters printed on the piano, from C up, as a US keyboard has them. */
const COMPUTER_KEY_NAMES = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J'];

function isWhite(key: number): boolean {
  return WHITE_STEPS.includes(key % SEMITONES_PER_OCTAVE);
}

/** The letter that plays this key. */
export function computerKeyName(key: number): string {
  return COMPUTER_KEY_NAMES[key % SEMITONES_PER_OCTAVE] ?? '';
}

/** The keys to show for these notes: from the C or F below the lowest to the B or E above the highest, and at least an octave. */
export function pianoFor(notes: readonly SongNote[]): Piano {
  const pressed = notes.length === 0 ? [MIDDLE_C] : notes.map(({ key }) => key);
  let lowest = pressed.reduce((low, key) => Math.min(low, key));
  let highest = pressed.reduce((high, key) => Math.max(high, key));
  while (!STARTS.includes(lowest % SEMITONES_PER_OCTAVE)) lowest -= 1;
  while (!ENDS.includes(highest % SEMITONES_PER_OCTAVE) || highest - lowest < FEWEST_STEPS) {
    highest += 1;
  }
  const keys: PianoKey[] = [];
  let whiteCount = 0;
  for (let key = lowest; key <= highest; key += 1) {
    const isBlack = !isWhite(key);
    const width = isBlack ? BLACK_WIDTH : 1;
    keys.push({ key, isBlack, width, left: isBlack ? whiteCount - width / 2 : whiteCount });
    if (!isBlack) whiteCount += 1;
  }
  return { keys, whiteCount };
}

/** How far a computer key is above C, in semitones; undefined for a key that plays nothing. */
export function computerKeyStep(code: string): number | undefined {
  return COMPUTER_KEYS[code];
}

/** The key a letter sounds: the one with its name nearest to `around`, so it is in the octave the song plays in. */
export function nearestOctave(step: number, around: number): number {
  const above =
    (step - (around % SEMITONES_PER_OCTAVE) + 2 * SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
  return above > SEMITONES_PER_OCTAVE / 2 ? around + above - SEMITONES_PER_OCTAVE : around + above;
}
