import type { LiveNote } from './live-score';
import type { PitchStaffPlan } from './pitch-staff-plan';
import { hertzToSemitones, spellKey, trueSemitones } from './read-pitch';

/** One pitch as a piano-roll bar: how high it really sounds in semitones above C0, and how many cents it is from the nearest key. */
export type RollBar = {
  note: LiveNote;
  text: string;
  block: string;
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

/** Lays out the pitches of a thread's pitch staff as piano-roll bars, each at its true height: from the hertz it sounds at, or else from its name. */
export function planPianoRoll(staff: PitchStaffPlan): PianoRollPlan {
  const bars = staff.chords.flatMap(({ note, pitches }) =>
    pitches.map(({ text, block, hz, pitch }): RollBar => {
      const semitones = hz === undefined ? trueSemitones(pitch) : hertzToSemitones(hz);
      const nearestKey = Math.round(semitones);
      const centsFromKey = Math.round((semitones - nearestKey) * CENTS_PER_SEMITONE);
      return { note, text, block, semitones, nearestKey, centsFromKey };
    }),
  );
  const heights = bars.map(({ semitones }) => semitones);
  return {
    top: Math.ceil(Math.max(...heights)) + MARGIN_KEYS,
    bottom: Math.floor(Math.min(...heights)) - MARGIN_KEYS,
    bars,
  };
}

/** Every key the roll shows, top to bottom, as semitones above C0. */
export function rollKeys(roll: PianoRollPlan): number[] {
  const keys: number[] = [];
  for (let key = roll.top; key >= roll.bottom; key--) keys.push(key);
  return keys;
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
