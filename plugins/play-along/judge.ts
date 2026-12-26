import type { SongNote } from './song';

// How one note went: played, this many seconds after its time (less than 0 is before it), or gone by.
type NoteResult = { kind: 'played'; late: number } | { kind: 'missed' };

/** Each note's result, in the order of the notes; undefined while it can still be played. */
export type NoteResults = (NoteResult | undefined)[];

/** A key press on the song's time. */
export type KeyPress = { key: number; at: number };

const SEMITONES_PER_OCTAVE = 12;
// Of two notes an octave apart played at about the same time, a press plays the one on its very key.
const OTHER_OCTAVE_SECONDS = 0.03;

// Whether two keys have the same name, like C 4 and C 5.
function isSameName(first: number, second: number): boolean {
  return (first - second) % SEMITONES_PER_OCTAVE === 0;
}

/** The place of the note a press plays: the nearest one in time with that key's name still to be played, no more than `slack` seconds of song time away. Any octave counts, as a small piano or a row of letters can't reach them all. A press that fits none plays none. */
export function findPlayedNote(
  notes: readonly SongNote[],
  results: NoteResults,
  press: KeyPress,
  slack: number,
): number | undefined {
  let found: number | undefined;
  let nearest = Infinity;
  for (let index = 0; index < notes.length; index += 1) {
    const note = notes[index];
    if (note === undefined || note.at > press.at + slack) break;
    const distance = Math.abs(note.at - press.at);
    const isOpen = results[index] === undefined && distance <= slack;
    if (!isOpen || !isSameName(note.key, press.key)) continue;
    const rank = note.key === press.key ? distance : distance + OTHER_OCTAVE_SECONDS;
    if (rank >= nearest) continue;
    nearest = rank;
    found = index;
  }
  return found;
}

/** Marks every note that went by unplayed: its time was more than `slack` seconds before `songTime`. */
export function markMissed(
  notes: readonly SongNote[],
  results: NoteResults,
  songTime: number,
  slack: number,
): void {
  for (let index = 0; index < notes.length; index += 1) {
    const note = notes[index];
    if (note === undefined || note.at + slack >= songTime) return;
    results[index] ??= { kind: 'missed' };
  }
}

/** The first note still to be played, for a song that waits. */
export function findNextNote(
  notes: readonly SongNote[],
  results: NoteResults,
): SongNote | undefined {
  return notes.find((_note, index) => results[index] === undefined);
}
