import {
  addFractions,
  compareFractions,
  fractionToNumber,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';
import { canShareBeam } from './beam-groups';
import { isPowerOfTwoValue } from './note-heads';
import type { ScoreMeasure, ScoreMeter, WrittenNote } from './services';
import {
  isRest,
  markHeads,
  tupletGroupSize,
  timeHeads,
  tupletSize,
  writeEvent,
  writeRest,
  writeTuplet,
} from './tuplets';
import type { ScoreEvent } from './tuplets';

// In whole notes. Bars outside these fit no real music, and would make a note into thousands of bars.
const SHORTEST_BAR = 1 / 64;
const LONGEST_BAR = 64;

/** Bars being filled: the bars so far, how far into the last one the next note starts, and the meter they are in. */
type Bars = {
  measures: ScoreMeasure[];
  position: Fraction;
  barLength: Fraction;
  meter: ScoreMeter;
};

function lastMeasure(bars: Bars): ScoreMeasure {
  const last = bars.measures.at(-1);
  if (last !== undefined) return last;
  const first: ScoreMeasure = { notes: [] };
  bars.measures.push(first);
  return first;
}

// A full bar starts the next one; a tuplet that runs over carries its extra into it.
function moveOn(bars: Bars, length: Fraction): void {
  bars.position = addFractions(bars.position, length);
  while (compareFractions(bars.position, bars.barLength) >= 0) {
    bars.position = subtractFractions(bars.position, bars.barLength);
    bars.measures.push({ notes: [] });
  }
}

// Marks each note a beam may go on to from the note before it in its bar.
function markBeams(bars: Bars, notes: readonly WrittenNote[]): void {
  let place = bars.position;
  let before = lastMeasure(bars).notes.at(-1);
  let beforePlace = before === undefined ? place : subtractFractions(place, before.length);
  for (const note of notes) {
    const isJoined =
      before !== undefined &&
      canShareBeam({ note: before, place: beforePlace }, { note, place }, bars.meter);
    if (isJoined) note.canJoinBeam = true;
    before = note;
    beforePlace = place;
    place = addFractions(place, note.length);
  }
}

function addNotes(bars: Bars, notes: WrittenNote[], length: Fraction): void {
  markBeams(bars, notes);
  lastMeasure(bars).notes.push(...notes);
  moveOn(bars, length);
}

// A note that crosses a bar line is split there and tied across it.
function addPlainEvent(bars: Bars, event: ScoreEvent): void {
  const heads: WrittenNote[] = [];
  let left = event.length;
  while (left.top > 0) {
    const room = subtractFractions(bars.barLength, bars.position);
    const piece = compareFractions(left, room) < 0 ? left : room;
    left = subtractFractions(left, piece);
    const notes = isRest(event)
      ? writeRest(piece, bars.position, bars.barLength, bars.meter)
      : writeEvent(event, piece);
    const last = notes.at(-1);
    if (last !== undefined && left.top > 0) last.isTiedToNext = !isRest(event);
    addNotes(bars, notes, piece);
    heads.push(...notes);
  }
  markHeads(heads, event);
  timeHeads(heads, event);
}

/** The numbers a time signature shows for a meter: 2 beats of 3/8 shows 6 over 8. */
export function meterNumbers(meter: StartingMusic['meter']): { top: number; bottom: number } {
  return { top: meter.beatsPerBar * meter.beatValue.top, bottom: meter.beatValue.bottom };
}

/** One of music's meters as a part has it, with the numbers its time signature shows. */
export function scoreMeter(meter: StartingMusic['meter']): ScoreMeter {
  return { ...meter, ...meterNumbers(meter) };
}

/** True for a meter sheet music can show: a bar of at least 1/64 and at most 64 whole notes, with a beat like 1/4 or 3/8. */
export function canWriteMeter(meter: StartingMusic['meter']): boolean {
  if (!isPowerOfTwoValue(makeFraction(1, meter.beatValue.bottom))) return false;
  const barLength = fractionToNumber(barLengthOf(meter));
  return barLength >= SHORTEST_BAR && barLength <= LONGEST_BAR;
}

/** How long one bar of a meter is, in whole notes. */
export function barLengthOf(meter: StartingMusic['meter']): Fraction {
  return multiplyFractions(makeFraction(meter.beatsPerBar, 1), meter.beatValue);
}

// A new meter starts a new bar, even when the bar before it is not full, so the meter is written at a bar line.
function changeMeter(bars: Bars, meter: ScoreMeter): void {
  bars.barLength = barLengthOf(meter);
  bars.meter = meter;
  if (bars.position.top === 0) return;
  // A tuplet that ran over leaves an empty bar after its own.
  const cut = bars.measures.findLast((measure) => measure.notes.length > 0);
  if (cut !== undefined) cut.isCutShort = true;
  bars.measures.push({ notes: [] });
  bars.position = makeFraction(0, 1);
}

// A note this long, in whole notes, is a slip like 100000 for 1/4. Writing it all would fill the computer's memory.
const LONGEST_EVENT = makeFraction(1000, 1);
// Far more bars than any song has.
export const MOST_MEASURES = 20_000;

function cutToLongest(event: ScoreEvent): ScoreEvent {
  return compareFractions(event.length, LONGEST_EVENT) > 0
    ? { ...event, length: LONGEST_EVENT }
    : event;
}

/** How long these events last together, in whole notes. */
export function totalLength(events: readonly ScoreEvent[]): Fraction {
  return events.reduce((total, event) => addFractions(total, event.length), makeFraction(0, 1));
}

/** Writes a part's events into bars of its meter, with tuplets kept whole in the bar they start in. A pickup is a short first bar. */
export function layOutMeasures(
  played: readonly ScoreEvent[],
  meter: ScoreMeter,
  pickup: Fraction | undefined,
): ScoreMeasure[] {
  const events = played.map(cutToLongest);
  const barLength = barLengthOf(meter);
  // The pickup is the end of a bar, so the first bar starts that far before its end.
  const position = pickup === undefined ? makeFraction(0, 1) : subtractFractions(barLength, pickup);
  const bars: Bars = { measures: [], position, barLength, meter };
  let index = 0;
  while (index < events.length && bars.measures.length < MOST_MEASURES) {
    const event = events[index];
    if (event === undefined) break;
    if (event.change?.meter !== undefined) changeMeter(bars, event.change.meter);
    if (tupletSize(event.length) === 1) {
      addPlainEvent(bars, event);
      index += 1;
      continue;
    }
    const group = events.slice(index, index + tupletGroupSize(events, index));
    addNotes(bars, writeTuplet(group), totalLength(group));
    index += group.length;
  }
  return bars.measures.filter((measure) => measure.notes.length > 0);
}
