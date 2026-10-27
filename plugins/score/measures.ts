import { addFractions, makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { isLess } from './note-heads';
import type { ScoreMeasure, ScoreMeter, WrittenNote } from './services';
import { isRest, tupletGroupSize, tupletSize, writeEvent, writeTuplet } from './tuplets';
import type { ScoreEvent } from './tuplets';

/** Bars being filled: the bars so far, and how far into the last one the next note starts. */
type Bars = { measures: ScoreMeasure[]; position: Fraction; barLength: Fraction };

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
  while (!isLess(bars.position, bars.barLength)) {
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
  let left = event.length;
  while (left.top > 0) {
    const room = subtractFractions(bars.barLength, bars.position);
    const piece = isLess(left, room) ? left : room;
    left = subtractFractions(left, piece);
    const notes = writeEvent(event, piece);
    const last = notes.at(-1);
    if (last !== undefined && left.top > 0) last.isTiedToNext = !isRest(event);
    addNotes(bars, notes, piece);
  }
}

function totalLength(events: readonly ScoreEvent[]): Fraction {
  return events.reduce((total, event) => addFractions(total, event.length), makeFraction(0, 1));
}

/** Writes a part's events into bars of its meter, with tuplets kept whole in the bar they start in. */
export function layOutMeasures(events: readonly ScoreEvent[], meter: ScoreMeter): ScoreMeasure[] {
  const barLength = multiplyFractions(makeFraction(meter.beatsPerBar, 1), meter.beatValue);
  const bars: Bars = { measures: [], position: makeFraction(0, 1), barLength };
  let index = 0;
  while (index < events.length) {
    const event = events[index];
    if (event === undefined) break;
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
