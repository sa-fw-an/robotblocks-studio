import { findRepeats } from './find-repeats';
import type { BarRepeats, Repeat } from './find-repeats';
import type { BarRepeat, JumpMark } from './services';

// Jumps that would play more bars than this are a broken file, not music.
const MOST_PLAYED_BARS = 20000;

function hasJump(bar: BarRepeat | undefined, jump: JumpMark): boolean {
  return bar !== undefined && bar.jumps.includes(jump);
}

/** Where play has got to: the bar, the bar play last jumped to, which time through each repeat begun it
 * is, and whether play has jumped back by a D.C. or D.S. */
type Place = {
  index: number;
  jumpedTo: number;
  passes: Map<Repeat, number>;
  isJumpedBack: boolean;
};

// After a jump back, a repeat is played once, on its last pass, so only its last ending plays, as
// the standard rule is, unless the file says the repeat is played after the jump too.
function passOf(place: Place, repeat: Repeat): number {
  const isLastPass = place.isJumpedBack && !repeat.isRepeatedAfterJump;
  return place.passes.get(repeat) ?? (isLastPass ? repeat.times : 1);
}

function placeAt(index: number): Place {
  return { index, jumpedTo: index, passes: new Map(), isJumpedBack: true };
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
  if (coda !== undefined) return placeAt(coda);
  if (jumps.taken.has(index)) return undefined;
  if (hasJump(bar, 'daCapo') || hasJump(bar, 'dalSegno')) {
    jumps.taken.add(index);
    const target = hasJump(bar, 'daCapo') ? 0 : segnoBefore(bars, index);
    return placeAt(target);
  }
  return undefined;
}

// After a bar that played: back to its repeat's start for the next pass, but never to before where play
// last jumped to, or a jump; undefined to go on.
function placeBack(
  bars: readonly BarRepeat[],
  repeat: Repeat | undefined,
  place: Place,
  jumps: Jumps,
): Place | undefined {
  if (repeat !== undefined && passOf(place, repeat) < repeat.times) {
    place.passes.set(repeat, passOf(place, repeat) + 1);
    return { ...place, index: Math.max(repeat.start, place.jumpedTo) };
  }
  return jumpPlace(bars, place, jumps);
}

// A repeat that is over starts again from its first pass if an outer repeat comes back to it.
function placeAfter(place: Place, { over }: BarRepeats): Place {
  for (const repeat of over) place.passes.delete(repeat);
  return { ...place, index: place.index + 1 };
}

/** The bars' indexes in played order: repeats, endings, then D.C. and D.S. jumps (README, playOrder).
 * Undefined when they would play more than 20000 bars, which only a broken file does. */
export function playOrder(bars: readonly BarRepeat[]): number[] | undefined {
  if (bars.length > MOST_PLAYED_BARS) return undefined;
  const repeats = findRepeats(bars);
  const order: number[] = [];
  const jumps = findJumps(bars);
  let place: Place = { index: 0, jumpedTo: 0, passes: new Map(), isJumpedBack: false };
  for (let bar = bars[0]; bar !== undefined; bar = bars[place.index]) {
    const here = repeats[place.index] ?? { over: [] };
    const chooser = here.choosesEnding;
    const isPlayed = chooser === undefined || bar.endings.includes(passOf(place, chooser));
    if (isPlayed) order.push(place.index);
    if (order.length > MOST_PLAYED_BARS) return undefined;
    const back = isPlayed ? placeBack(bars, here.goesBack, place, jumps) : undefined;
    place = back ?? placeAfter(place, here);
  }
  return order;
}
