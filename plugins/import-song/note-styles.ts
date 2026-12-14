import type { NewBlock } from '../tools/services';
import type { Segment } from './part-segments';

/** How a segment's notes play: their volume from the file's dynamics (undefined when the file
 * gives none yet), and whether they are staccato. */
export type NoteStyle = { volume: number | undefined; isStaccato: boolean };

/** A segment's style, by its notes. The newest note's volume wins, so a held note doesn't hide a
 * new mark. A rest keeps the style before it, so it doesn't break a staccato or volume holder. */
export function styleOf(segment: Segment, before: NoteStyle | undefined): NoteStyle {
  if (segment.notes.length === 0 && before !== undefined) return before;
  return {
    volume: segment.notes.findLast((note) => note.volume !== undefined)?.volume,
    isStaccato: segment.notes.some((note) => note.isStaccato === true),
  };
}

export function isSameStyle(first: NoteStyle, second: NoteStyle): boolean {
  return first.volume === second.volume && first.isStaccato === second.isStaccato;
}

/** Blocks played in a style: inside a `staccato` when staccato, and inside a `set-volume` when the file gives a volume. */
export function styledBlocks(style: NoteStyle, blocks: NewBlock[]): NewBlock[] {
  const played = style.isStaccato ? [{ name: 'music.staccato', inside: { do: blocks } }] : blocks;
  if (style.volume === undefined) return played;
  return [{ name: 'music.set-volume', slots: { volume: style.volume }, inside: { do: played } }];
}
