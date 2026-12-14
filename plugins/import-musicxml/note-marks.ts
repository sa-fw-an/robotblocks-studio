import type { ReaderTools } from './part-reading';
import { childNamed, childrenNamed } from './xml-elements';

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
