import { addFractions, compareFractions, makeFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { barLengthOf, MOST_MEASURES, totalLength } from './measures';
import { isSameMeter } from './part-events';
import type { PlayedNote } from './played-notes';
import type { ScoreChange, ScoreMeter } from './services';
import { endMarks, isRest, startMarks } from './tuplets';
import type { ScoreEvent } from './tuplets';

type MeterPlace = { place: Fraction; meter: ScoreMeter };

/** Where a thread's bars fall: each meter it plays in and the place it starts, first the one at the start, its pickup, and the place its music ends. */
export type BarPlan = { meters: MeterPlace[]; pickup: Fraction | undefined; end: Fraction };

/** Where the bars of these notes fall when they start in this meter, with this pickup. */
export function barPlanOf(
  notes: readonly PlayedNote[],
  meter: ScoreMeter,
  pickup: Fraction | undefined,
): BarPlan {
  const start = makeFraction(0, 1);
  const meters: MeterPlace[] = [{ place: start, meter }];
  let end = start;
  for (const { change, start: place, value } of notes) {
    const last = meters.at(-1);
    if (
      last !== undefined &&
      change?.meter !== undefined &&
      !isSameMeter(change.meter, last.meter)
    ) {
      // A meter set before the first note is the one the thread starts in.
      if (compareFractions(place, last.place) <= 0) last.meter = change.meter;
      else meters.push({ place, meter: change.meter });
    }
    end = addFractions(place, value);
  }
  return { meters, pickup, end };
}

function isSamePickup(first: Fraction | undefined, second: Fraction | undefined): boolean {
  if (first === undefined || second === undefined) return first === second;
  return compareFractions(first, second) === 0;
}

function hasSameBars(first: BarPlan, second: BarPlan): boolean {
  const end = compareFractions(first.end, second.end) < 0 ? first.end : second.end;
  const metersIn = (plan: BarPlan) =>
    plan.meters.filter(({ place }) => compareFractions(place, end) < 0);
  const [firstMeters, secondMeters] = [metersIn(first), metersIn(second)];
  return (
    isSamePickup(first.pickup, second.pickup) &&
    firstMeters.length === secondMeters.length &&
    firstMeters.every(({ place, meter }, index) => {
      const other = secondMeters[index];
      if (other === undefined) return false;
      return compareFractions(place, other.place) === 0 && isSameMeter(meter, other.meter);
    })
  );
}

/** Whether every thread's bars start together for as long as both play. */
export function haveSameBars(plans: readonly BarPlan[]): boolean {
  return plans.every((plan, index) =>
    plans.slice(index + 1).every((other) => hasSameBars(plan, other)),
  );
}

type BarStart = { place: Fraction; meter?: ScoreMeter };

// Every bar line of the plan up to a place, with the meter that starts there, if a new one does.
function barStarts({ meters, pickup }: BarPlan, end: Fraction): BarStart[] {
  const starts: BarStart[] = [];
  let [now, next, ...later] = meters;
  if (now === undefined) return starts;
  let from = makeFraction(0, 1);
  if (pickup !== undefined) from = subtractFractions(pickup, barLengthOf(now.meter));
  while (compareFractions(from, end) < 0 && starts.length < MOST_MEASURES) {
    const barEnd: Fraction = addFractions(from, barLengthOf(now.meter));
    if (next !== undefined && compareFractions(next.place, barEnd) <= 0) {
      now = next;
      [next, ...later] = later;
      starts.push(now);
      from = now.place;
    } else {
      starts.push({ place: barEnd });
      from = barEnd;
    }
  }
  return starts;
}

type Piece = { length: Fraction; barStart: BarStart | undefined };

// A piece that starts a bar brings the bar's meter in place of any the event itself changed to.
function pieceChange(event: ScoreEvent, isFirst: boolean, meter: ScoreMeter | undefined) {
  const change: ScoreChange = isFirst ? { ...event.change } : {};
  delete change.meter;
  if (meter !== undefined) change.meter = meter;
  return Object.keys(change).length === 0 ? {} : { change };
}

// The first piece carries the words and changes, and the last what leads to the next note.
function writePieces(event: ScoreEvent, pieces: readonly Piece[]): ScoreEvent[] {
  const { pitches, drums, marks, lyrics, tiedPitches } = event;
  return pieces.map(({ length, barStart }, index) => {
    const [isFirst, isLast] = [index === 0, index === pieces.length - 1];
    const ownMarks = { ...(isFirst && startMarks(marks)), ...(isLast && endMarks(marks)) };
    return {
      pitches,
      drums,
      length,
      ...pieceChange(event, isFirst, barStart?.meter),
      ...(Object.keys(ownMarks).length > 0 && { marks: ownMarks }),
      ...(isFirst && lyrics !== undefined && { lyrics }),
      ...(isLast && tiedPitches !== undefined && { tiedPitches }),
      isTiedToNext: isLast ? event.isTiedToNext === true : !isRest(event),
      isBarStart: barStart !== undefined,
    };
  });
}

/** Cuts a part's events at the bar lines of another part, tying the pieces, so both parts have the same bars. A tuplet is cut too, so no bar is too long. */
export function cutAtBars(events: readonly ScoreEvent[], plan: BarPlan): ScoreEvent[] {
  const lines = barStarts(plan, totalLength(events));
  let lineCount = 0;
  let place = makeFraction(0, 1);
  let barStart: BarStart | undefined;
  return events.flatMap((event) => {
    const pieces: Piece[] = [];
    let left = event.length;
    while (left.top > 0) {
      const line = lines[lineCount];
      const room = line === undefined ? left : subtractFractions(line.place, place);
      const length = compareFractions(left, room) < 0 ? left : room;
      pieces.push({ length, barStart });
      barStart = undefined;
      place = addFractions(place, length);
      left = subtractFractions(left, length);
      if (line === undefined || compareFractions(place, line.place) < 0) continue;
      barStart = line;
      lineCount += 1;
    }
    return writePieces(event, pieces);
  });
}
