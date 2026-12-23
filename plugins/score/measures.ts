import {
  addFractions,
  compareFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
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

function addNotes(bars: Bars, notes: WrittenNote[], length: Fraction): void {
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
export function meterNumbers(meter: ScoreMeter): { top: number; bottom: number } {
  return { top: meter.beatsPerBar * meter.beatValue.top, bottom: meter.beatValue.bottom };
}

/** How long one bar of a meter is, in whole notes. */
export function barLengthOf(meter: ScoreMeter): Fraction {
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

function totalLength(events: readonly ScoreEvent[]): Fraction {
  return events.reduce((total, event) => addFractions(total, event.length), makeFraction(0, 1));
}

/** Writes a part's events into bars of its meter, with tuplets kept whole in the bar they start in. A pickup is a short first bar. */
export function layOutMeasures(
  events: readonly ScoreEvent[],
  meter: ScoreMeter,
  pickup: Fraction | undefined,
): ScoreMeasure[] {
  const barLength = barLengthOf(meter);
  // The pickup is the end of a bar, so the first bar starts that far before its end.
  const position = pickup === undefined ? makeFraction(0, 1) : subtractFractions(barLength, pickup);
  const bars: Bars = { measures: [], position, barLength, meter };
  let index = 0;
  while (index < events.length) {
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
