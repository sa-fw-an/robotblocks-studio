import type { NewBlock } from '../tools/services';
import type { Segment } from './part-segments';

/** How a segment's notes play: their volume from the file's dynamics (undefined when the file
 * gives none yet), and whether they are staccato. */
export type NoteStyle = { volume: number | undefined; isStaccato: boolean };

// Sheet music marks a chord's staccato on one of its notes, so one is enough. A note held from
// before or on after the segment is never cut short.
function isStaccatoSegment(segment: Segment): boolean {
  const isHeld = segment.heldKeys.length > 0 || segment.starts.length < segment.notes.length;
  return !isHeld && segment.starts.some((note) => note.isStaccato === true);
}

/** A segment's style, by the notes that start in it; the newest one's volume wins. A segment
 * where no note starts, like a rest, keeps the style before it, so it doesn't break a holder. */
export function styleOf(segment: Segment, before: NoteStyle | undefined): NoteStyle {
  if (segment.starts.length === 0 && before !== undefined) return before;
  return {
    volume: segment.starts.findLast((note) => note.volume !== undefined)?.volume,
    isStaccato: isStaccatoSegment(segment),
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
