import type { RecordedNote } from './recording';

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
