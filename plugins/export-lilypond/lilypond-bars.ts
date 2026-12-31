import { addFractions, fractionToText } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { ScoreMeasure, ScorePart } from '../score/services';

/** How long a bar's notes and rests last together, in whole notes. */
export function playedLength(measure: ScoreMeasure): Fraction {
  return measure.notes.map((note) => note.length).reduce(addFractions);
}

// What puts a part's bar lines where they are: each bar's meter, and the length of a short bar.
function barsOf(part: ScorePart): string[] {
  let meter = part.meter;
  return part.measures.map((measure, index) => {
    meter = measure.notes[0]?.change?.meter ?? meter;
    const pickup = index === 0 ? part.pickup : undefined;
    const short = measure.isCutShort === true ? playedLength(measure) : pickup;
    const length = short === undefined ? 'full' : fractionToText(short);
    return `${String(meter.top)}/${String(meter.bottom)} ${length}`;
  });
}

/** True when the parts' bar lines fall together in the same meters, for as long as each part plays. */
export function haveSameBars(parts: readonly ScorePart[]): boolean {
  const bars = parts.map(barsOf);
  const longest = bars.reduce((one, other) => (other.length > one.length ? other : one), []);
  return bars.every((own) => own.every((bar, index) => bar === longest[index]));
}
