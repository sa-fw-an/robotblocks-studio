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

// How many times the repeat that ends at each bar plays in all. With endings, it is the largest number
// of the endings from that bar on: with `|1 … :|2 …` twice, with `|1 … :|2 … :|3 …` three times.
function timesPlayed(bars: readonly BarRepeat[]): number[] {
  let lastEnding = 0;
  const times = bars.toReversed().map((bar) => {
    lastEnding = hasEndings(bar) ? Math.max(lastEnding, ...bar.endings) : 0;
    if (bar.endsRepeat === 0) return 0;
    return Math.min(hasEndings(bar) ? lastEnding : bar.endsRepeat, MOST_PASSES);
  });
  return times.toReversed();
}

// A repeat that starts in an ending, as in `:|2 |: … :|`, is played after that ending was chosen, so
// from its sign on, the ending's bars play every time. A first ending there is the new repeat's own.
function readyBars(bars: readonly BarRepeat[]): BarRepeat[] {
  const times = timesPlayed(bars);
  let isChosen = false;
  return bars.map((bar, index) => {
    const before = bars[index - 1];
    const isNewEnding = bar.endings.join() !== before?.endings.join();
    if (isNewEnding) isChosen = false;
    const isOwnEnding = isNewEnding && bar.endings.includes(1);
    if (bar.startsRepeat && hasEndings(before) && !isOwnEnding) isChosen = true;
    return { ...bar, endsRepeat: times[index] ?? 0, endings: isChosen ? [] : bar.endings };
  });
}

/** Where play has got to: the bar, the bar its repeat goes back to, which time through it is, and
 * whether play has jumped back by a D.C. or D.S. */
type Place = { index: number; start: number; pass: number; isJumpedBack: boolean };

// After a jump back, a repeat is played once, on its last pass, so only its last ending plays, as
// the standard rule is, unless the file says the repeat is played after the jump too.
function firstPass(bars: readonly BarRepeat[], start: number, isJumpedBack: boolean): number {
  if (!isJumpedBack) return 1;
  const end = bars.findIndex((bar, index) => index >= start && bar.endsRepeat > 0);
  const bar = bars[end];
  if (bar === undefined || bar.isRepeatedAfterJump) return 1;
  return bar.endsRepeat;
}

function sectionFrom(bars: readonly BarRepeat[], index: number, isJumpedBack: boolean): Place {
  return { index, start: index, pass: firstPass(bars, index, isJumpedBack), isJumpedBack };
}

/** The song's jumps: the bars whose D.C. or D.S. is taken, and its coda signs, found once, as looking for them at every bar would freeze the page on a long song. */
type Jumps = { taken: Set<number>; hasToCoda: boolean; firstCoda: number; lastCoda: number };

function findJumps(bars: readonly BarRepeat[]): Jumps {
  return {
    taken: new Set(),
    hasToCoda: bars.some((bar) => hasJump(bar, 'toCoda')),
    firstCoda: bars.findIndex((bar) => hasJump(bar, 'coda')),
    lastCoda: bars.findLastIndex((bar) => hasJump(bar, 'coda')),
  };
}

// The coda to go to from this bar. It leaves from a To Coda mark; or, in a file that writes none,
// from the first of two coda signs, as sheet music draws the same sign at both places.
function codaFrom(bars: readonly BarRepeat[], index: number, jumps: Jumps): number | undefined {
  if (jumps.lastCoda <= index) return undefined;
  const isFirstSign = !jumps.hasToCoda && index === jumps.firstCoda;
  if (!isFirstSign && !hasJump(bars[index], 'toCoda')) return undefined;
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
function jumpPlace(bars: readonly BarRepeat[], place: Place, jumps: Jumps): Place | undefined {
  const { index, isJumpedBack } = place;
  const bar = bars[index];
  if (isJumpedBack && hasJump(bar, 'fine')) return { ...place, index: bars.length };
  const coda = isJumpedBack ? codaFrom(bars, index, jumps) : undefined;
  if (coda !== undefined) return sectionFrom(bars, coda, true);
  if (jumps.taken.has(index)) return undefined;
  if (hasJump(bar, 'daCapo') || hasJump(bar, 'dalSegno')) {
    jumps.taken.add(index);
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
  jumps: Jumps,
): Place {
  const { index, start, pass } = place;
  const bar = bars[index];
  const onward = { ...place, index: index + 1 };
  if (!isPlayed || bar === undefined) return onward;
  if (pass < bar.endsRepeat) {
    return { ...place, index: start, pass: pass + 1 };
  }
  const jumped = jumpPlace(bars, place, jumps);
  if (jumped !== undefined) return jumped;
  const isLastEndingDone = hasEndings(bar) && !hasEndings(bars[index + 1]);
  if (bar.endsRepeat > 0 || isLastEndingDone) {
    return sectionFrom(bars, index + 1, place.isJumpedBack);
  }
  return onward;
}

/** The bars' indexes in played order: repeats, endings, then D.C. and D.S. jumps (README, playOrder).
 * Undefined when they would play more than 20000 bars, which only a broken file does. */
export function playOrder(writtenBars: readonly BarRepeat[]): number[] | undefined {
  if (writtenBars.length > MOST_PLAYED_BARS) return undefined;
  const bars = readyBars(writtenBars);
  const order: number[] = [];
  const jumps = findJumps(bars);
  let place = sectionFrom(bars, 0, false);
  for (let bar = bars[0]; bar !== undefined; bar = bars[place.index]) {
    if (bar.startsRepeat && place.index !== place.start) {
      place = sectionFrom(bars, place.index, place.isJumpedBack);
    }
    const isPlayed = !hasEndings(bar) || bar.endings.includes(place.pass);
    if (isPlayed) order.push(place.index);
    if (order.length > MOST_PLAYED_BARS) return undefined;
    place = nextPlace(bars, place, isPlayed, jumps);
  }
  return order;
}
