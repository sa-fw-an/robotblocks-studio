import type { NewBlock } from '../tools/services';
import type { Segment } from './part-segments';
import type { Hairpin } from './services';

/** How a segment's notes play: their volume from the file's dynamics (undefined when the file
 * gives none yet), their hairpin, and whether they are accented and staccato. */
export type NoteStyle = {
  volume: number | undefined;
  hairpin: Hairpin | undefined;
  isAccented: boolean;
  isStaccato: boolean;
};

// Each note under a hairpin changes by music's own crescendo step.
const HAIRPIN_STEP = 5;

// Sheet music marks a chord's staccato on one of its notes, so one is enough. A note held from
// before or on after the segment is never cut short.
function isStaccatoSegment(segment: Segment): boolean {
  const isHeld = segment.heldKeys.length > 0 || segment.starts.length < segment.notes.length;
  return !isHeld && segment.starts.some((note) => note.isStaccato === true);
}

/** A segment's style, by the notes that start in it; the newest one's volume and hairpin win. A segment
 * where no note starts, like a rest, keeps the style before it, so it doesn't break a holder. */
export function styleOf(segment: Segment, before: NoteStyle | undefined): NoteStyle {
  const { starts } = segment;
  if (starts.length === 0 && before !== undefined) return before;
  return {
    volume: starts.findLast((note) => note.volume !== undefined)?.volume,
    hairpin: starts.findLast((note) => note.hairpin !== undefined)?.hairpin,
    isAccented: starts.some((note) => note.isAccented === true),
    isStaccato: isStaccatoSegment(segment),
  };
}

/** Whether two styles play at one volume under one hairpin, so they can share its holders. */
export function isSameLoudness(first: NoteStyle, second: NoteStyle): boolean {
  return first.volume === second.volume && first.hairpin === second.hairpin;
}

/** Whether two styles are both accented or not, and both staccato or not. */
export function isSameMarks(first: NoteStyle, second: NoteStyle): boolean {
  return first.isAccented === second.isAccented && first.isStaccato === second.isStaccato;
}

function holder(name: string, blocks: NewBlock[]): NewBlock[] {
  return [{ name, inside: { do: blocks } }];
}

/** Blocks played with a style's marks: inside `accent`, then `staccato`, when it has them. */
export function markedBlocks(style: NoteStyle, blocks: NewBlock[]): NewBlock[] {
  const played = style.isStaccato ? holder('music.staccato', blocks) : blocks;
  return style.isAccented ? holder('music.accent', played) : played;
}

/** Blocks played at a style's loudness: inside `set-volume`, then `crescendo` or `decrescendo`,
 * when it has them. */
export function loudnessBlocks(style: NoteStyle, blocks: NewBlock[]): NewBlock[] {
  let played = blocks;
  if (style.hairpin !== undefined) {
    const slots = { change: HAIRPIN_STEP };
    played = [{ name: `music.${style.hairpin}`, slots, inside: { do: played } }];
  }
  if (style.volume === undefined) return played;
  return [{ name: 'music.set-volume', slots: { volume: style.volume }, inside: { do: played } }];
}
