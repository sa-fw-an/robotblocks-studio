import type { BarRepeat } from './services';

/** A repeat: the bar it goes back to, how many times it plays in all (0 when nothing ends it), and whether it plays again after a D.C. or D.S. jump. */
export type Repeat = { start: number; times: number; isRepeatedAfterJump: boolean };

/** What the player needs at each bar: the repeat that goes back at its end, the repeat whose pass chooses its ending, and the repeats that are over after it. */
export type BarRepeats = { goesBack?: Repeat; choosesEnding?: Repeat; over: Repeat[] };

// A repeat played more often than this is a broken file, and would make a huge project.
const MOST_PASSES = 16;

// A repeat not closed yet, innermost last. `isSigned` is true from a forward repeat sign; `inside`
// is the ending of an outer repeat that it starts in, like "1", or "" for none.
type OpenRepeat = { repeat: Repeat; isSigned: boolean; inside: string };

function endingOf(bar: BarRepeat | undefined): string {
  return bar?.endings.join() ?? '';
}

// A repeat's ending is not its last when the next bar is in it too, or in a later ending; a first ending is the next repeat's.
function goesOn(ending: string, next: BarRepeat | undefined): boolean {
  const following = endingOf(next);
  return following !== '' && (following === ending || next?.endings.includes(1) !== true);
}

// A first ending that starts with a repeat sign is that repeat's own, unless it goes on after the repeat's end.
function isOwnEnding(bars: readonly BarRepeat[], start: number): boolean {
  const ending = endingOf(bars[start]);
  if (endingOf(bars[start - 1]) === ending || bars[start]?.endings.includes(1) !== true)
    return false;
  let end = start;
  while (bars[end]?.endsRepeat === 0 && endingOf(bars[end + 1]) === ending) end += 1;
  return endingOf(bars[end + 1]) !== ending;
}

function openAt(start: number, isSigned: boolean, inside: string): OpenRepeat {
  return { repeat: { start, times: 0, isRepeatedAfterJump: false }, isSigned, inside };
}

// A repeat sign opens a repeat inside the one still open, when that one has a sign of its own or is in an ending.
function openSigned(open: OpenRepeat[], bars: readonly BarRepeat[], index: number): void {
  const inside = isOwnEnding(bars, index) ? '' : endingOf(bars[index]);
  const outer = open.at(-1);
  if (outer?.repeat.start === index) outer.isSigned = true;
  else {
    if (outer?.isSigned === false && inside === '') open.pop();
    open.push(openAt(index, true, inside));
  }
}

// The open repeat whose pass chooses this bar's ending: the innermost one that did not start inside it.
function endingChooser(open: readonly OpenRepeat[], ending: string): Repeat | undefined {
  return ending === '' ? undefined : open.findLast(({ inside }) => inside !== ending)?.repeat;
}

// `|1 |: … :|2` has one end sign for two repeats: it ends the one with the endings.
function dropUnended(open: OpenRepeat[], ending: string, next: BarRepeat | undefined): void {
  if (ending === '' || endingOf(next) === ending || !goesOn(ending, next)) return;
  while (open.at(-1)?.inside === ending) open.pop();
}

// With endings, a repeat plays as many times as its largest ending number; a first ending alone still goes back once.
function countTimes(repeat: Repeat, bar: BarRepeat, hasOwnEnding: boolean): void {
  const fewest = bar.endsRepeat > 0 ? 2 : 1;
  const times = hasOwnEnding ? Math.max(fewest, ...bar.endings) : bar.endsRepeat;
  repeat.times = Math.min(Math.max(repeat.times, times), MOST_PASSES);
}

// The innermost repeat is over after its end sign or its last ending; so is each outer one whose last ending ends there too.
function closeOver(open: OpenRepeat[], bar: BarRepeat, next: BarRepeat | undefined): Repeat[] {
  const over: Repeat[] = [];
  let ending = endingOf(bar);
  let hasEndSign = bar.endsRepeat > 0;
  for (let last = open.at(-1); last !== undefined; last = open.at(-1)) {
    const isInOwnEnding = ending !== '' && last.inside !== ending;
    const isOver = isInOwnEnding ? !goesOn(ending, next) : hasEndSign;
    if (!isOver) break;
    over.push(last.repeat);
    open.pop();
    ending = last.inside;
    hasEndSign = false;
  }
  return over;
}

/** Pairs each repeat's start with its end, as brackets pair, so a repeat can hold others inside it. */
export function findRepeats(bars: readonly BarRepeat[]): BarRepeats[] {
  const open: OpenRepeat[] = [];
  return bars.map((bar, index) => {
    const next = bars[index + 1];
    const ending = endingOf(bar);
    if (open.length === 0) open.push(openAt(index, false, ''));
    if (bar.startsRepeat) openSigned(open, bars, index);
    if (bar.endsRepeat > 0) dropUnended(open, ending, next);
    const choosesEnding = endingChooser(open, ending);
    const innermost = open.at(-1)?.repeat;
    if (choosesEnding !== undefined) countTimes(choosesEnding, bar, true);
    const goesBack = bar.endsRepeat > 0 ? innermost : undefined;
    if (goesBack !== undefined) {
      if (goesBack !== choosesEnding) countTimes(goesBack, bar, false);
      goesBack.isRepeatedAfterJump ||= bar.isRepeatedAfterJump;
    }
    return { goesBack, choosesEnding, over: closeOver(open, bar, next) };
  });
}
