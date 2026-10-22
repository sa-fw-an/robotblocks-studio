import { fractionToNumber, isPlainObject, readFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { pitchToText, readPitchName, readPitchText, writePitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';

// The SI unit symbol, written the same in every language like ♯ and ♭, so it is notation, not words.
/** How hertz are written after a number, like `440 Hz`, on blocks and in `music.notePlayed`. */
export const HERTZ_SYMBOL = 'Hz';
const HERTZ_TEXT = /^(.*?)\s*hz$/i;

function readPitchObject(value: PlainValue): PitchValue | undefined {
  if (!isPlainObject(value)) return undefined;
  const { name, octave } = value;
  if (typeof name !== 'string' || typeof octave !== 'number' || !Number.isInteger(octave)) {
    return undefined;
  }
  const pitchName = readPitchName(name);
  return pitchName === undefined ? undefined : { name: writePitchName(pitchName), octave };
}

// It comes from a project file or another block, so it is checked here (04 §6.1).
/** Reads a value as a named pitch (saved, or text like `C4`), or as a number of hertz. Undefined when it is neither. */
export function readPitch(value: PlainValue): PitchValue | number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return readPitchText(value);
  return readPitchObject(value);
}

/** The pitch as people read it, like `sol 4` or `440 Hz`. */
export function pitchValueToText(value: PlainValue): string {
  const pitch = readPitch(value);
  if (pitch === undefined) return '';
  return typeof pitch === 'number' ? `${String(pitch)} ${HERTZ_SYMBOL}` : pitchToText(pitch);
}

/** Reads typed text as a pitch to save: a pitch like `sol 4`, or hertz like `440` or `440 Hz`. */
export function readTypedPitch(text: string): PlainValue | undefined {
  const pitch = readPitchText(text);
  if (pitch !== undefined) return pitch;
  const hertz = readFraction(HERTZ_TEXT.exec(text.trim())?.[1] ?? text);
  return hertz === undefined ? undefined : fractionToNumber(hertz);
}
