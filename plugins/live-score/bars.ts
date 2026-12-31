import {
  divideFractions,
  fractionToNumber,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';

/** How a thread counts bars: the whole notes played where its meter began, that bar's number, and how long a bar is. */
export type BarCount = { from: Fraction; firstBar: number; barLength: Fraction };

// A thread not heard starting is taken to be in 4/4, so one bar is one whole note.
export const FIRST_BAR_COUNT: BarCount = {
  from: makeFraction(0, 1),
  firstBar: 1,
  barLength: makeFraction(1, 1),
};

/** How long one bar of a meter is, in whole notes. */
export function barLengthOf(meter: StartingMusic['meter']): Fraction {
  return multiplyFractions(makeFraction(meter.beatsPerBar, 1), meter.beatValue);
}

function barsSince(count: BarCount, wholeNotesPlayed: Fraction): Fraction {
  return divideFractions(subtractFractions(wholeNotesPlayed, count.from), count.barLength);
}

/** How a thread counts bars from its first note, in its first meter: a pickup shorter than a bar comes before bar 1, as bar 0. */
export function startBars(pickup: Fraction | undefined, barLength: Fraction): BarCount {
  const isUsable = pickup !== undefined && fractionToNumber(pickup) < fractionToNumber(barLength);
  return { from: isUsable ? pickup : makeFraction(0, 1), firstBar: 1, barLength };
}

/** The bar, counted from 1, that a note starting after this many whole notes falls in; 0 in a pickup. */
export function barAt(count: BarCount, wholeNotesPlayed: Fraction): number {
  const bars = barsSince(count, wholeNotesPlayed);
  return count.firstBar + Math.floor(bars.top / bars.bottom);
}

/** Counts bars of a new length from a note on: a new meter starts a new bar, as sheet music writes it. */
export function changeMeter(
  count: BarCount,
  wholeNotesPlayed: Fraction,
  barLength: Fraction,
): BarCount {
  const bar = barAt(count, wholeNotesPlayed);
  // A fraction is always reduced, so a whole number of bars has a bottom of 1.
  const firstBar = barsSince(count, wholeNotesPlayed).bottom === 1 ? bar : bar + 1;
  return { from: wholeNotesPlayed, firstBar, barLength };
}

/** A bar line: the run time of the note that starts the bar, the bar's number, and the room in pixels a key or meter change there takes after the line. */
export type BarLine = { at: number; bar: number; room: number };

/** A note as bar lines need it: its run time, its bar, and the room a change before it takes. */
type BarNote = { start: number; bar: number; room: number };

/** Where each bar starts, the first bar too: at the note that starts it. Only bars after the first get a line. */
export function barStarts(notes: readonly BarNote[]): BarLine[] {
  const [first] = notes;
  if (first === undefined) return [];
  return [{ at: first.start, bar: first.bar, room: first.room }, ...barLines(notes)];
}

/** Where a thread's bar lines go: before each note that starts a new bar. */
export function barLines(notes: readonly BarNote[]): BarLine[] {
  const lines: BarLine[] = [];
  notes.forEach((note, index) => {
    const before = notes[index - 1];
    if (before !== undefined && note.bar > before.bar) {
      lines.push({ at: note.start, bar: note.bar, room: note.room });
    }
  });
  return lines;
}
