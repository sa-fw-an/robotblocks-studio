import type { BarRepeat, JumpMark } from './services';

// A repeat played more often than this is a broken file, and would make a huge project.
const MOST_PASSES = 16;
// Jumps that would play more bars than this are a broken file, not music.
const MOST_PLAYED_BARS = 20000;

function hasEndings(bar: BarRepeat | undefined): boolean {
  return bar !== undefined && bar.endings.length > 0;
}

function hasJump(bar: BarRepeat | undefined, jump: JumpMark): boolean {
  return bar !== undefined && bar.jumps.includes(jump);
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

/** Where play has got to: the bar, the bar its repeat goes back to, which time through it is, and
 * whether play has jumped back by a D.C. or D.S. */
type Place = { index: number; start: number; pass: number; isJumpedBack: boolean };

// After a jump back, a repeat is played once, on its last pass, so only its last ending plays, as
// the standard rule is, unless the file says the repeat is played after the jump too.
function firstPass(bars: readonly BarRepeat[], start: number, isJumpedBack: boolean): number {
  if (!isJumpedBack) return 1;
  const end = bars.findIndex((bar, index) => index >= start && bar.endsRepeat > 0);
  if (end === -1 || bars[end]?.isRepeatedAfterJump === true) return 1;
  return timesPlayed(bars, end);
}

function sectionFrom(bars: readonly BarRepeat[], index: number, isJumpedBack: boolean): Place {
  return { index, start: index, pass: firstPass(bars, index, isJumpedBack), isJumpedBack };
}

// A To Coda mark; or, in a file that writes no To Coda, the first of two coda signs, as sheet
// music draws the same sign at both places.
function isToCoda(bars: readonly BarRepeat[], index: number): boolean {
  if (hasJump(bars[index], 'toCoda')) return true;
  if (bars.some((bar) => hasJump(bar, 'toCoda'))) return false;
  return bars.findIndex((bar) => hasJump(bar, 'coda')) === index && codaAfter(bars, index) !== -1;
}

function codaAfter(bars: readonly BarRepeat[], index: number): number {
  return bars.findIndex((bar, at) => at > index && hasJump(bar, 'coda'));
}

// D.S. goes back to the nearest segno before it, or to the start when there is none.
function segnoBefore(bars: readonly BarRepeat[], index: number): number {
  return Math.max(
    0,
    bars.findLastIndex((bar, at) => at <= index && hasJump(bar, 'segno')),
  );
}

// At a bar's end, once its repeat is done: after a jump back, Fine ends the piece and To Coda goes
// to the coda; a D.C. or D.S. jumps back, each only once.
function jumpPlace(
  bars: readonly BarRepeat[],
  place: Place,
  taken: Set<number>,
): Place | undefined {
  const { index, isJumpedBack } = place;
  const bar = bars[index];
  if (isJumpedBack && hasJump(bar, 'fine')) return { ...place, index: bars.length };
  const coda = codaAfter(bars, index);
  if (isJumpedBack && isToCoda(bars, index) && coda !== -1) return sectionFrom(bars, coda, true);
  if (taken.has(index)) return undefined;
  if (hasJump(bar, 'daCapo') || hasJump(bar, 'dalSegno')) {
    taken.add(index);
    const target = hasJump(bar, 'daCapo') ? 0 : segnoBefore(bars, index);
    return sectionFrom(bars, target, true);
  }
  return undefined;
}

// After a bar: back to the repeat's start for the next pass, a jump, or on to the next bar. Once a
// repeat is done, or its last ending, the next repeat starts after it.
function nextPlace(
  bars: readonly BarRepeat[],
  place: Place,
  isPlayed: boolean,
  taken: Set<number>,
): Place {
  const { index, start, pass } = place;
  const bar = bars[index];
  const onward = { ...place, index: index + 1 };
  if (!isPlayed || bar === undefined) return onward;
  if (bar.endsRepeat > 0 && pass < timesPlayed(bars, index)) {
    return { ...place, index: start, pass: pass + 1 };
  }
  const jumped = jumpPlace(bars, place, taken);
  if (jumped !== undefined) return jumped;
  const isLastEndingDone = hasEndings(bar) && !hasEndings(bars[index + 1]);
  if (bar.endsRepeat > 0 || isLastEndingDone) {
    return sectionFrom(bars, index + 1, place.isJumpedBack);
  }
  return onward;
}

/** The bars' indexes in played order: repeats, endings, then D.C. and D.S. jumps (README, playOrder).
 * Undefined when they would play more than 20000 bars, which only a broken file does. */
export function playOrder(bars: readonly BarRepeat[]): number[] | undefined {
  const order: number[] = [];
  const taken = new Set<number>();
  let place = sectionFrom(bars, 0, false);
  for (let bar = bars[0]; bar !== undefined; bar = bars[place.index]) {
    if (bar.startsRepeat && place.index !== place.start) {
      place = sectionFrom(bars, place.index, place.isJumpedBack);
    }
    const isPlayed = !hasEndings(bar) || bar.endings.includes(place.pass);
    if (isPlayed) order.push(place.index);
    if (order.length > MOST_PLAYED_BARS) return undefined;
    place = nextPlace(bars, place, isPlayed, taken);
  }
  return order;
}
