import { compareFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { Hairpin } from '../import-song/services';
import type { PartReading, ReaderTools } from './part-reading';
import { childNamed, childrenNamed } from './xml-elements';

/** A mark that holds from its time in the measure on, like a dynamics mark's volume. */
export type TimedMark<Value> = { at: Fraction; value: Value };

// A `<wedge>` is a hairpin; MusicXML calls a decrescendo a diminuendo. A stop ends it.
const WEDGE_HAIRPINS = new Map<string, Hairpin | undefined>([
  ['crescendo', 'crescendo'],
  ['diminuendo', 'decrescendo'],
  ['stop', undefined],
]);

/** The volume of the first dynamics mark inside an element, like the `<mf/>` of
 * `<dynamics><mf/></dynamics>`, or undefined when it holds none our volumes know. */
export function dynamicsVolume(element: Element, tools: ReaderTools): number | undefined {
  const marks = [...element.getElementsByTagName('dynamics')].flatMap((dynamics) => [
    ...dynamics.children,
  ]);
  return marks.map((mark) => tools.volumeOf(mark.tagName)).find((volume) => volume !== undefined);
}

/** The hairpin a direction's `<wedge>` starts, or undefined for one it stops; null when it holds no wedge. */
export function wedgeHairpin(direction: Element): Hairpin | undefined | null {
  const type = direction.getElementsByTagName('wedge')[0]?.getAttribute('type') ?? '';
  return WEDGE_HAIRPINS.has(type) ? WEDGE_HAIRPINS.get(type) : null;
}

/** Whether a note's articulations hold this one, like `staccato` or `accent`. */
export function hasArticulation(note: Element, name: string): boolean {
  return childrenNamed(note, 'notations')
    .flatMap((notations) => childrenNamed(notations, 'articulations'))
    .some((articulations) => childNamed(articulations, name) !== undefined);
}

// Sorting keeps marks at one time in the file's order, so the last written wins.
function byTime<Value>(marks: readonly TimedMark<Value>[]): TimedMark<Value>[] {
  return marks.toSorted((first, second) => compareFractions(first.at, second.at));
}

// The value of the last mark at or before a time, else the value the measure starts with.
function valueAt<Value>(marks: readonly TimedMark<Value>[], at: Fraction, start: Value): Value {
  const mark = marks.findLast((each) => compareFractions(each.at, at) <= 0);
  return mark === undefined ? start : mark.value;
}

/** Gives each note of the measure the volume and hairpin of the last marks at or before its start,
 * else the ones the measure starts with. The measure's last marks in time hold on into the next. */
export function giveTimedMarks(reading: PartReading): void {
  const volumes = byTime(reading.volumeMarks);
  const hairpins = byTime(reading.hairpinMarks);
  for (const note of reading.music.notes) {
    const volume = valueAt(volumes, note.start, reading.volume);
    if (volume !== undefined) note.volume = volume;
    const hairpin = valueAt(hairpins, note.start, reading.hairpin);
    if (hairpin !== undefined) note.hairpin = hairpin;
  }
  reading.volume = volumes.at(-1)?.value ?? reading.volume;
  const lastHairpin = hairpins.at(-1);
  if (lastHairpin !== undefined) reading.hairpin = lastHairpin.value;
}
