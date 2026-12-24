import { fractionFromNumber, fractionToText, makeFraction, readFraction } from '@rbs/plugin-api';
import type { Fraction, ProjectSlotValue } from '@rbs/plugin-api';

/** A meter as the Meter tool holds it: beats in a bar, the note value of one beat, like 3/8, and the strong beats from 1. */
export type ToolMeter = { beats: number; beatValue: Fraction; strongBeats: number[] };

// The limit on the beats box; the beat value can be any note value, as `set-meter` allows.
export const MOST_BEATS = 16;
// More in a part of the beat value is a slip of the finger, and too long for the meter sign.
const MOST_IN_A_PART = 10_000;
const DEFAULT_BEATS = 4;
const QUARTER_NOTE: Fraction = { top: 1, bottom: 4 };
const BEATS_IN_A_GROUP = 3;

function isBeatValue(beatValue: Fraction, top: number, bottom: number): boolean {
  return beatValue.top * bottom === top * beatValue.bottom;
}

// A compound meter counted in its small beats, like 6/8, 9/8, 12/8 or 9/16: its beats come in threes.
function isCompoundInSmallBeats(beats: number, beatValue: Fraction): boolean {
  const isSmallBeat = isBeatValue(beatValue, 1, 8) || isBeatValue(beatValue, 1, 16);
  return isSmallBeat && beats > BEATS_IN_A_GROUP && beats % BEATS_IN_A_GROUP === 0;
}

/** The strong beats for a new meter: the first of each group of three in a compound meter (1, 4 and 7 in 9/8), 1 and 3 in any 4-beat meter (4/4, or 12/8 counted in four), else only 1. */
function defaultStrongBeats(beats: number, beatValue: Fraction): number[] {
  if (isCompoundInSmallBeats(beats, beatValue)) {
    const groups = beats / BEATS_IN_A_GROUP;
    return Array.from({ length: groups }, (_unused, group) => group * BEATS_IN_A_GROUP + 1);
  }
  if (beats === 4) return [1, 3];
  return [1];
}

function wholeAtLeastOne(number: number): number {
  return Math.max(1, Math.round(number));
}

/** A new meter, with beats kept from 1 to 16 and each part of the beat value a whole number from 1 to 10,000, and its default strong beats. */
export function makeMeter(beats: number, beatValue: Fraction): ToolMeter {
  const keptBeats = Math.min(MOST_BEATS, wholeAtLeastOne(beats));
  const keptValue = {
    top: Math.min(MOST_IN_A_PART, wholeAtLeastOne(beatValue.top)),
    bottom: Math.min(MOST_IN_A_PART, wholeAtLeastOne(beatValue.bottom)),
  };
  return {
    beats: keptBeats,
    beatValue: keptValue,
    strongBeats: defaultStrongBeats(keptBeats, keptValue),
  };
}

/** Makes a beat strong, or weak again. */
export function toggleStrongBeat(meter: ToolMeter, beat: number): ToolMeter {
  const isStrong = meter.strongBeats.includes(beat);
  const strongBeats = isStrong
    ? meter.strongBeats.filter((strong) => strong !== beat)
    : [...meter.strongBeats, beat].toSorted((left, right) => left - right);
  return { ...meter, strongBeats };
}

function readNoteValue(value: ProjectSlotValue | undefined): Fraction | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return fractionFromNumber(value);
  if (typeof value === 'string') return readFraction(value);
  return undefined;
}

// A slot comes from a project file, so it is checked here: anything but a note value above 0 reads as 1/4.
/** Reads a note value slot, like `'3/8'` or `0.5`, as the beat value, exactly. */
export function readBeatValue(value: ProjectSlotValue | undefined): Fraction {
  const beatValue = readNoteValue(value);
  return beatValue !== undefined && beatValue.top > 0 ? beatValue : QUARTER_NOTE;
}

/** The meter a `set-meter` block holds, or 4/4 when there is none. */
export function readSetMeter(slots: Record<string, ProjectSlotValue> | undefined): ToolMeter {
  const beats = typeof slots?.beats === 'number' ? slots.beats : DEFAULT_BEATS;
  return makeMeter(beats, readBeatValue(slots?.value));
}

/** The beat value as a note value slot saves it: a whole value as a number, any other as text like `3/8`. */
export function beatValueSlot(beatValue: Fraction): ProjectSlotValue {
  const reduced = makeFraction(beatValue.top, beatValue.bottom);
  return reduced.bottom === 1 ? reduced.top : fractionToText(reduced);
}
