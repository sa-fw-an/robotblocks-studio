import type { HitBooking, NoteBooking } from '../sound/services';

/** One note of a part to play: its piano key in semitones above C0, how high it really sounds, and when, in seconds of song time. */
export type SongNote = {
  key: number;
  hz: number;
  at: number;
  seconds: number;
  instrument: string;
};

/** One sound the song books, and the stack it comes from: a note with a pitch, or a hit, like a drum. */
export type SongSound = { stack: string; at: number } & (
  { kind: 'note'; note: Omit<NoteBooking, 'at'> } | { kind: 'hit'; hit: Omit<HitBooking, 'at'> }
);

/** One bar: its number as sheet music counts it, when it starts, how long it is in seconds, and its beats. */
export type SongBar = { number: number; at: number; seconds: number; beats: number };

/** What one stack plays that a person can play too: at least one pitch. The name is empty when its Start has none. */
export type SongPart = { stack: string; name: string; notes: SongNote[]; bars: SongBar[] };

/** The open project's song. `isCut` is true when the project plays on after what was read, and `hasFailed` when a block's error ended it. */
export type Song = {
  parts: SongPart[];
  sounds: SongSound[];
  isCut: boolean;
  hasFailed: boolean;
};

/** What a person plays in one go: a whole part, or some of its bars, with everything that sounds meanwhile. */
export type PracticeSong = {
  stack: string;
  notes: SongNote[];
  sounds: SongSound[];
  bars: SongBar[];
  startAt: number;
  endAt: number;
};

/** Times this close are the same moment: adding up note lengths leaves tiny differences. */
export const SAME_TIME_SECONDS = 0.001;
// The song's last note may be a very long one, so the end waits this long for it at most.
const LONGEST_END_SECONDS = 4;

/** The bar a song time is in. */
export function barAt(bars: readonly SongBar[], at: number): SongBar | undefined {
  return bars.findLast((bar) => bar.at <= at + SAME_TIME_SECONDS) ?? bars[0];
}

/** When the last note has been heard. */
export function endOfNotes(notes: readonly SongNote[]): number {
  return notes.reduce(
    (end, note) => Math.max(end, note.at + Math.min(note.seconds, LONGEST_END_SECONDS)),
    0,
  );
}

/** A whole part to play. A part that comes in late starts one bar before its first note, so nobody waits long. */
export function wholePart(song: Song, part: SongPart): PracticeSong {
  const { stack, notes, bars } = part;
  const firstBar = barAt(bars, notes[0]?.at ?? 0);
  const barBefore = bars[bars.findIndex((bar) => bar === firstBar) - 1];
  const startAt = (barBefore ?? firstBar)?.at ?? 0;
  return { stack, notes, sounds: song.sounds, bars, startAt, endAt: endOfNotes(notes) };
}
