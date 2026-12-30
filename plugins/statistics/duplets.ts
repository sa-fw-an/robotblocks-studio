import {
  addFractions,
  isPlainObject,
  makeFraction,
  multiplyFractions,
  readFraction,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction, PlainObject, PlainValue, SentMessage } from '@rbs/plugin-api';
import type { ReceivedNotePlayed } from '../music/services';

/** How many beats make a bar, and the note value of one beat. */
export type Meter = { beatsPerBar: number; beatValue: Fraction };

// A note whose length could be half of a duplet: where it ends, and whether it made a sound.
type HalfDuplet = { end: Fraction; isSounding: boolean };

function isSame(first: Fraction, second: Fraction): boolean {
  return subtractFractions(first, second).top === 0;
}

function fractionIn(value: PlainValue | undefined): Fraction | undefined {
  return typeof value === 'string' ? readFraction(value) : undefined;
}

// A duplet is two even notes in the time the meter splits in three: in 6/8, two notes in the time of three 1/8 notes.
function dupletNoteValue({ beatsPerBar, beatValue }: Meter): Fraction | undefined {
  // A dotted beat, like the 3/8 of a 6/8 counted in two, is itself three notes long.
  if (beatValue.top === 3) return multiplyFractions(beatValue, makeFraction(1, 2));
  if (beatsPerBar % 3 === 0) return multiplyFractions(beatValue, makeFraction(3, 2));
  return undefined;
}

function readMeter(data: PlainObject): Meter | undefined {
  const beatValue = fractionIn(data.beatValue);
  if (typeof data.beatsPerBar !== 'number' || beatValue === undefined) return undefined;
  return { beatsPerBar: data.beatsPerBar, beatValue };
}

function hasSound(data: ReceivedNotePlayed): boolean {
  return [data.pitches, data.drums].some((list) => Array.isArray(list) && list.length > 0);
}

// Counts one thread's notes in duplets: each two in a row that have the duplet's note value.
function countInThread(messages: readonly PlainObject[], startingMeter: Meter): number {
  let meter = startingMeter;
  let waiting: HalfDuplet | undefined;
  let count = 0;
  for (const data of messages) {
    meter = readMeter(data) ?? meter;
    const start = fractionIn(data.wholeNotesPlayed);
    const value = fractionIn(data.noteValue);
    if (start === undefined || value === undefined) continue;
    const half = dupletNoteValue(meter);
    if (half === undefined || !isSame(value, half)) {
      waiting = undefined;
      continue;
    }
    const isSounding = hasSound(data);
    if (waiting !== undefined && isSame(waiting.end, start)) {
      count += Number(waiting.isSounding) + Number(isSounding);
      waiting = undefined;
    } else {
      waiting = { end: addFractions(start, value), isSounding };
    }
  }
  return count;
}

/** How many sounding notes of a run are in duplets, from its `music.notePlayed` and `music.meterChanged` messages. */
export function countDuplets(messages: readonly SentMessage[], startingMeter: Meter): number {
  const byThread = new Map<PlainValue, PlainObject[]>();
  for (const { name, data } of messages) {
    if (name !== 'music.notePlayed' && name !== 'music.meterChanged') continue;
    if (!isPlainObject(data) || data.thread === undefined) continue;
    byThread.set(data.thread, [...(byThread.get(data.thread) ?? []), data]);
  }
  const counts = [...byThread.values()].map((thread) => countInThread(thread, startingMeter));
  return counts.reduce((sum, count) => sum + count, 0);
}
