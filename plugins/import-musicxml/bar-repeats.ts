import type { BarRepeat } from '../import-song/services';
import { measureJumps } from './measure-jumps';
import { childrenNamed } from './xml-elements';

// A backward repeat with no `times` plays its music twice.
const TIMES_PLAYED = 2;

function barlinesOf(measure: Element | undefined, name: string): Element[] {
  if (measure === undefined) return [];
  return childrenNamed(measure, 'barline').flatMap((barline) => childrenNamed(barline, name));
}

// An ending's `number` lists the passes it plays on, like "1" or "1, 2".
function endingNumbers(ending: Element): number[] {
  return (ending.getAttribute('number') ?? '')
    .split(/[\s,]+/)
    .map(Number)
    .filter((number) => Number.isInteger(number) && number > 0);
}

// An ending may be drawn with no number. It plays on the pass after the ending before it, or on the first.
function endingPasses(ending: Element, before: readonly number[]): number[] {
  const numbers = endingNumbers(ending);
  return numbers.length > 0 ? numbers : [Math.max(0, ...before) + 1];
}

function backwardRepeat(repeats: readonly Element[]): Element | undefined {
  return repeats.find((repeat) => repeat.getAttribute('direction') === 'backward');
}

function endsRepeat(repeats: readonly Element[]): number {
  const backward = backwardRepeat(repeats);
  if (backward === undefined) return 0;
  const times = Number(backward.getAttribute('times') ?? TIMES_PLAYED);
  return Number.isInteger(times) && times > 0 ? times : TIMES_PLAYED;
}

/** Each measure's repeats, from the first part's bar lines, and its jumps, from every part. `columns`
 * holds each measure of every part, the first part first (README, Repeats). */
export function barRepeats(columns: readonly (Element | undefined)[][]): BarRepeat[] {
  let endings: number[] = [];
  let endingsBefore: number[] = [];
  return columns.map((column) => {
    const measure = column[0];
    const repeats = barlinesOf(measure, 'repeat');
    const endingMarks = barlinesOf(measure, 'ending');
    const started = endingMarks.find((ending) => ending.getAttribute('type') === 'start');
    if (started !== undefined) endings = endingPasses(started, endingsBefore);
    const bar: BarRepeat = {
      startsRepeat: repeats.some((repeat) => repeat.getAttribute('direction') === 'forward'),
      endsRepeat: endsRepeat(repeats),
      endings,
      isRepeatedAfterJump: backwardRepeat(repeats)?.getAttribute('after-jump') === 'yes',
      jumps: measureJumps(column),
    };
    endingsBefore = endings;
    if (endingMarks.some((ending) => ending.getAttribute('type') !== 'start')) endings = [];
    return bar;
  });
}
