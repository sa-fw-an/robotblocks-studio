import type { RecordedNote } from './recording';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';

/** The longest length the note table offers, a whole note, in sixteenth notes. */
export const LONGEST_SIXTEENTHS = 16;

/** The notes with one note's length changed to this many sixteenth notes. */
export function changeLength(
  notes: readonly RecordedNote[],
  index: number,
  sixteenths: number,
): RecordedNote[] {
  const note = notes[index];
  return note === undefined ? [...notes] : notes.with(index, { ...note, sixteenths });
}

/** Tells whether a note splits into two equal halves, each a whole number of sixteenth notes. */
export function canSplit(note: RecordedNote): boolean {
  return note.sixteenths % 2 === 0;
}

/** The notes with one note cut into two equal halves, each with the same keys. */
export function splitNote(notes: readonly RecordedNote[], index: number): RecordedNote[] {
  const note = notes[index];
  if (note === undefined || !canSplit(note)) return [...notes];
  const half = { ...note, sixteenths: note.sixteenths / 2 };
  return notes.toSpliced(index, 1, half, half);
}

/** The notes without one of them. */
export function deleteNote(notes: readonly RecordedNote[], index: number): RecordedNote[] {
  return notes.toSpliced(index, 1);
}

/** The notes with a copy of one note added just after it, to change from there. */
export function addCopyAfter(notes: readonly RecordedNote[], index: number): RecordedNote[] {
  const note = notes[index];
  return note === undefined ? [...notes] : notes.toSpliced(index + 1, 0, { ...note });
}

// A rest made with the Rest key is a quarter note long, to change from there.
const REST_SIXTEENTHS = 4;

/** The notes with a quarter rest after them. */
export function addRest(notes: readonly RecordedNote[]): RecordedNote[] {
  return [...notes, { keys: [], sixteenths: REST_SIXTEENTHS }];
}

/** The notes with one note playing these keys instead, each key once, for the same length. No keys make it a rest. */
export function changeKeys(
  notes: readonly RecordedNote[],
  index: number,
  keys: readonly ToolKey[],
): RecordedNote[] {
  const note = notes[index];
  const ids = keys.map(keyId);
  const once = keys.filter((key, place) => ids.indexOf(keyId(key)) === place);
  return note === undefined ? [...notes] : notes.with(index, { ...note, keys: once });
}
