import type { BarRepeat } from './services';

// A repeat played more often than this is a broken file, and would make a huge project.
const MOST_PASSES = 16;

function hasEndings(bar: BarRepeat | undefined): boolean {
  return bar !== undefined && bar.endings.length > 0;
}

// The largest ending number from this bar on, through the endings that follow it: with `|1 … :|2 …`
// the repeat plays twice, with `|1 … :|2 … :|3 …` three times.
function lastEnding(bars: readonly BarRepeat[], index: number): number {
  let largest = 0;
  for (let at = index; hasEndings(bars[at]); at++) {
    largest = Math.max(largest, ...(bars[at]?.endings ?? []));
  }
  return largest;
}

// How many times the repeat that ends at this bar plays in all.
function timesPlayed(bars: readonly BarRepeat[], index: number): number {
  const bar = bars[index];
  if (bar === undefined) return 1;
  const times = hasEndings(bar) ? lastEnding(bars, index) : bar.endsRepeat;
  return Math.min(times, MOST_PASSES);
}

/** Where play has got to: the bar, the bar its repeat goes back to, and which time through it is. */
type Place = { index: number; start: number; pass: number };

// After a bar: back to the repeat's start for the next pass, or on to the next bar. Once a repeat
// is done, or its last ending, the next repeat starts after it.
function nextPlace(bars: readonly BarRepeat[], place: Place, isPlayed: boolean): Place {
  const { index, start, pass } = place;
  const bar = bars[index];
  const onward = { ...place, index: index + 1 };
  if (!isPlayed || bar === undefined) return onward;
  if (bar.endsRepeat > 0 && pass < timesPlayed(bars, index)) {
    return { index: start, start, pass: pass + 1 };
  }
  const isLastEndingDone = hasEndings(bar) && !hasEndings(bars[index + 1]);
  if (bar.endsRepeat > 0 || isLastEndingDone) {
    return { index: index + 1, start: index + 1, pass: 1 };
  }
  return onward;
}

/** The bars' indexes in the order they are played: each repeat played again, each ending only on its
 * own pass. A repeat goes back to the last forward repeat sign, or to just after the last repeat. */
export function playOrder(bars: readonly BarRepeat[]): number[] {
  const order: number[] = [];
  let place: Place = { index: 0, start: 0, pass: 1 };
  for (let bar = bars[0]; bar !== undefined; bar = bars[place.index]) {
    if (bar.startsRepeat && place.index !== place.start) {
      place = { ...place, start: place.index, pass: 1 };
    }
    const isPlayed = !hasEndings(bar) || bar.endings.includes(place.pass);
    if (isPlayed) order.push(place.index);
    place = nextPlace(bars, place, isPlayed);
  }
  return order;
}
