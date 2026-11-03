import {
  divideFractions,
  fractionToNumber,
  makeFraction,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

/** How a thread counts bars: the whole notes played where its meter began, that bar's number, and how long a bar is. */
export type BarCount = { from: Fraction; firstBar: number; barLength: Fraction };

// A thread starts in 4/4, so one bar is one whole note.
export const FIRST_BAR_COUNT: BarCount = {
  from: makeFraction(0, 1),
  firstBar: 1,
  barLength: makeFraction(1, 1),
};

function barsSince(count: BarCount, wholeNotesPlayed: Fraction): Fraction {
  return divideFractions(subtractFractions(wholeNotesPlayed, count.from), count.barLength);
}

/** How a thread counts bars from its first note, in its first meter: a pickup shorter than a bar comes before bar 1, as bar 0 (07 §7). */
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

/** A bar line: the run time of the note that starts the bar, and the bar's number. */
export type BarLine = { at: number; bar: number };

/** Where each bar starts, the first bar too: at the note that starts it. Only bars after the first get a line. */
export function barStarts(notes: readonly { start: number; bar: number }[]): BarLine[] {
  const [first] = notes;
  if (first === undefined) return [];
  return [{ at: first.start, bar: first.bar }, ...barLines(notes)];
}

/** Where a thread's bar lines go: before each note that starts a new bar. */
export function barLines(notes: readonly { start: number; bar: number }[]): BarLine[] {
  const lines: BarLine[] = [];
  notes.forEach((note, index) => {
    const before = notes[index - 1];
    if (before !== undefined && note.bar > before.bar)
      lines.push({ at: note.start, bar: note.bar });
  });
  return lines;
}
