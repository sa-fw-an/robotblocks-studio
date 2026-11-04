import type { BarRepeat } from '../import-song/services';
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

function endsRepeat(repeats: readonly Element[]): number {
  const backward = repeats.find((repeat) => repeat.getAttribute('direction') === 'backward');
  if (backward === undefined) return 0;
  const times = Number(backward.getAttribute('times') ?? TIMES_PLAYED);
  return Number.isInteger(times) && times > 0 ? times : TIMES_PLAYED;
}

/** Each measure's place in the repeats, from its bar lines: a forward repeat starts one, a backward
 * repeat ends one, and an ending lasts from its start to its stop (or discontinue). */
export function barRepeats(measures: readonly (Element | undefined)[]): BarRepeat[] {
  let endings: number[] = [];
  return measures.map((measure) => {
    const repeats = barlinesOf(measure, 'repeat');
    const endingMarks = barlinesOf(measure, 'ending');
    const started = endingMarks.find((ending) => ending.getAttribute('type') === 'start');
    if (started !== undefined) endings = endingNumbers(started);
    const bar: BarRepeat = {
      startsRepeat: repeats.some((repeat) => repeat.getAttribute('direction') === 'forward'),
      endsRepeat: endsRepeat(repeats),
      endings,
      isRepeatedAfterJump: false,
      jumps: [],
    };
    if (endingMarks.some((ending) => ending.getAttribute('type') !== 'start')) endings = [];
    return bar;
  });
}
