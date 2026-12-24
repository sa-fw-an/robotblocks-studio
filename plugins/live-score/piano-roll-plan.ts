import type { LiveNote } from './live-score';
import { hertzToSemitones, readPitch, spellKey, trueSemitones } from './read-pitch';

/** One pitch as a piano-roll bar: how high it really sounds in semitones above C0, how many cents it is from the nearest key,
 * and whether a tie held it on from the bar before, so it is drawn joined to that bar. */
export type RollBar = {
  note: LiveNote;
  text: string;
  block: string;
  isHeld: boolean;
  semitones: number;
  nearestKey: number;
  centsFromKey: number;
};

/** A thread's piano roll: the keys it shows, top and bottom, as semitones above C0, and its bars. */
export type PianoRollPlan = { top: number; bottom: number; bars: RollBar[] };

/** How tall one key's row is, in pixels. */
export const ROW_PIXELS = 10;

const LETTER_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const CENTS_PER_SEMITONE = 100;
// A key above and below the highest and lowest pitch, so no bar sits on the edge.
const MARGIN_KEYS = 1;
// A pitch far past hearing would need millions of rows and freeze the page, so only this many get a key.
const MOST_KEYS = 1000;

// A pitch that is no name or hertz, which music never sends, is left off.
function rollBars(note: LiveNote, a4: number): RollBar[] {
  return note.pitches.flatMap(({ text, block, hz, isHeld }): RollBar[] => {
    const pitch = readPitch(text);
    if (pitch === undefined) return [];
    const semitones = hz === undefined ? trueSemitones(pitch) : hertzToSemitones(hz, a4);
    const nearestKey = Math.round(semitones);
    const centsFromKey = Math.round((semitones - nearestKey) * CENTS_PER_SEMITONE);
    return [{ note, text, block, isHeld, semitones, nearestKey, centsFromKey }];
  });
}

/** Lays out the pitches of a thread's notes as piano-roll bars, each at its true height: from the hertz it sounds at, against the project's `a4`, or else from its name. Undefined when no note has a pitch. */
export function planPianoRoll(notes: readonly LiveNote[], a4: number): PianoRollPlan | undefined {
  const bars = notes.flatMap((note) => rollBars(note, a4));
  if (bars.length === 0) return undefined;
  const heights = bars.map(({ semitones }) => semitones);
  return {
    top: Math.ceil(Math.max(...heights)) + MARGIN_KEYS,
    bottom: Math.floor(Math.min(...heights)) - MARGIN_KEYS,
    bars,
  };
}

/** Every key the roll shows, top to bottom, as semitones above C0. */
export function rollKeys(roll: PianoRollPlan): number[] {
  const count = Math.min(roll.top - roll.bottom + 1, MOST_KEYS);
  return Array.from({ length: count }, (_key, index) => roll.top - index);
}

/** How far down the roll a height's middle is drawn, in pixels. A height between two keys sits between their rows. */
export function keyY(roll: PianoRollPlan, semitones: number): number {
  return (roll.top - semitones + 1 / 2) * ROW_PIXELS;
}

/** The roll's height in pixels. */
export function rollHeight(roll: PianoRollPlan): number {
  return (roll.top - roll.bottom + 1) * ROW_PIXELS;
}

/** Whether a key is a black key on a piano. */
export function isBlackKey(key: number): boolean {
  return spellKey(key).alter !== 0;
}

/** A key's name as a row shows it, like `C4` or `F♯4`. */
export function keyName(key: number): string {
  const { letter, alter, octave } = spellKey(key);
  return `${LETTER_NAMES[letter] ?? ''}${alter > 0 ? '♯' : ''}${String(octave)}`;
}
