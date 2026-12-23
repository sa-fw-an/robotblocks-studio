import { addFractions, fractionToNumber, makeFraction, readFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { readIsDrums, readOctaveShift } from './abc-key';

/** A meter, like 6 beats of 1/8. */
export type Meter = { beats: number; bottom: number };

/** What a `V:` field says: the voice's id, its name ('' when none), and whether it is a drum staff, when it says so. */
export type VoiceField = {
  id: string;
  name: string;
  isDrums?: boolean;
  isOneLineStaff?: boolean;
  octaveShift?: number;
};

const QUARTERS_PER_WHOLE = 4;
// A meter's bottom number is a power of 2; past 64 it is a broken file, not music. So is a meter of more than 64 beats.
const LARGEST_METER_NUMBER = 64;
const METER = /^\(?([\d\s+]+)\)?\s*\/\s*(\d+)$/;
const NAME = /\b(?:name|nm)\s*=\s*(?:"([^"]*)"|(\S+))/;
const QUOTED = /"[^"]*"/g;

function isMeterNumber(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= LARGEST_METER_NUMBER;
}

/** Reads an `M:` field: `C` is 4/4, `C|` is 2/2, `2+3/8` adds its beats, and `none` is free time.
 * Gives undefined for a meter it can't read. */
export function readMeter(value: string): Meter | 'none' | undefined {
  const text = value.trim();
  if (text === 'none' || text === '') return 'none';
  if (text === 'C') return { beats: 4, bottom: 4 };
  if (text === 'C|') return { beats: 2, bottom: 2 };
  const match = METER.exec(text);
  if (match === null) return undefined;
  const beats = (match[1] ?? '').split('+').reduce((sum, part) => sum + Number(part.trim()), 0);
  const bottom = Number(match[2]);
  return isMeterNumber(beats) && isMeterNumber(bottom) ? { beats, bottom } : undefined;
}

/** Reads a note length in whole notes, like an `L:` field's `1/8`. Undefined for 0 or less, or for no fraction. */
export function readNoteLength(text: string): Fraction | undefined {
  const length = readFraction(text.trim());
  return length !== undefined && length.top > 0 ? length : undefined;
}

/** The unit note length when a tune has no `L:` field: 1/16 when the meter is less than 3/4, else 1/8. */
export function defaultUnit(meter: Meter | 'none'): Fraction {
  if (meter !== 'none' && meter.beats / meter.bottom < 3 / 4) return makeFraction(1, 16);
  return makeFraction(1, 8);
}

/** Reads a `Q:` field as quarter notes a minute: `1/4=120`, `3/8=40`, `"Allegro" 1/4=120`, or the
 * old `120`, which counts unit notes. Gives undefined for a tempo it can't read. */
export function readTempo(value: string, unit: Fraction): number | undefined {
  const text = value.replace(QUOTED, ' ').trim();
  const [beatText = '', perMinuteText = ''] = text.includes('=') ? text.split('=') : ['', text];
  const perMinute = Number(perMinuteText.trim());
  if (!Number.isFinite(perMinute) || perMinute <= 0) return undefined;
  const beatWords = beatText
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '');
  const beats = beatWords.length === 0 ? [unit] : beatWords.map(readNoteLength);
  let beat = makeFraction(0, 1);
  for (const each of beats) {
    if (each === undefined) return undefined;
    beat = addFractions(beat, each);
  }
  return fractionToNumber(beat) * QUARTERS_PER_WHOLE * perMinute;
}

/** Reads a `V:` field, like `V:1 clef=bass name="Bass"`. */
export function readVoiceField(value: string): VoiceField {
  const match = NAME.exec(value);
  const name = (match?.[1] ?? match?.[2] ?? '').trim();
  const words = value.replace(QUOTED, ' ').trim().split(/\s+/);
  // The first word is the voice's own name, even when it is a clef's, like `V:bass`.
  const isDrums = readIsDrums(words.slice(1));
  // Our exporter writes a percussion line as a voice with one staff line.
  const isOneLineStaff = words.includes('stafflines=1');
  const octaveShift = readOctaveShift(words.slice(1));
  return {
    id: words[0] ?? '',
    name,
    ...(isDrums === undefined ? {} : { isDrums }),
    isOneLineStaff,
    ...(octaveShift === undefined ? {} : { octaveShift }),
  };
}
