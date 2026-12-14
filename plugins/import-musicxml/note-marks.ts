import { compareFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { PartReading, ReaderTools } from './part-reading';
import { childNamed, childrenNamed } from './xml-elements';

/** A dynamics mark's volume, from its time in the measure on. */
export type VolumeMark = { at: Fraction; volume: number };

/** The volume of the first dynamics mark inside an element, like the `<mf/>` of
 * `<dynamics><mf/></dynamics>`, or undefined when it holds none our volumes know. */
export function dynamicsVolume(element: Element, tools: ReaderTools): number | undefined {
  const marks = [...element.getElementsByTagName('dynamics')].flatMap((dynamics) => [
    ...dynamics.children,
  ]);
  return marks.map((mark) => tools.volumeOf(mark.tagName)).find((volume) => volume !== undefined);
}

/** Whether a note's articulations hold a `<staccato/>`. */
export function isStaccato(note: Element): boolean {
  return childrenNamed(note, 'notations')
    .flatMap((notations) => childrenNamed(notations, 'articulations'))
    .some((articulations) => childNamed(articulations, 'staccato') !== undefined);
}

/** Gives each note of the measure the volume of the last mark at or before its start, else the
 * volume the measure starts at. The measure's last mark in time holds on into the next measure. */
export function giveVolumes(reading: PartReading): void {
  // Sorting keeps marks at one time in the file's order, so the last written wins.
  const marks = reading.volumeMarks.toSorted((first, second) =>
    compareFractions(first.at, second.at),
  );
  for (const note of reading.music.notes) {
    const mark = marks.findLast((each) => compareFractions(each.at, note.start) <= 0);
    const volume = mark?.volume ?? reading.volume;
    if (volume !== undefined) note.volume = volume;
  }
  reading.volume = marks.at(-1)?.volume ?? reading.volume;
}
