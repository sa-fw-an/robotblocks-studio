import type { TuneNote } from './snap-lengths';

// In semitones above C0: C1. The pitch blocks play anything lower an octave higher.
const LOWEST_KEY = 12;
/** The highest key a note can have, in semitones above C0: B9. */
export const HIGHEST_KEY = 119;
/** The longest length the tool offers, a whole note, in sixteenth notes. */
export const LONGEST_SIXTEENTHS = 16;

/** The tune with every note this many semitones higher, or the same tune when one would leave the keys there are. */
export function moveTune(notes: readonly TuneNote[], semitones: number): TuneNote[] {
  const moved = notes.map((note) => ({
    ...note,
    semitone: note.semitone === undefined ? undefined : note.semitone + semitones,
  }));
  // Only the way it moves counts, so a tune kept from below the lowest key can still go up.
  const isKey = (semitone: number) =>
    semitones > 0 ? semitone <= HIGHEST_KEY : semitone >= LOWEST_KEY;
  const isInside = moved.every(({ semitone }) => semitone === undefined || isKey(semitone));
  return isInside ? moved : [...notes];
}

/** The tune with one note this many semitones higher. A rest stays a rest. */
export function moveNote(notes: readonly TuneNote[], index: number, semitones: number): TuneNote[] {
  return notes.map((note, place) =>
    place === index ? (moveTune([note], semitones)[0] ?? note) : note,
  );
}

/** The tune with one note's length changed to this many sixteenth notes. */
export function changeLength(
  notes: readonly TuneNote[],
  index: number,
  sixteenths: number,
): TuneNote[] {
  return notes.map((note, place) => (place === index ? { ...note, sixteenths } : note));
}

/** The tune with one note cut in two. An odd length gives the first part the longer half; a sixteenth stays whole. */
export function splitNote(notes: readonly TuneNote[], index: number): TuneNote[] {
  const note = notes[index];
  if (note === undefined || note.sixteenths < 2) return [...notes];
  const second = Math.floor(note.sixteenths / 2);
  const first = note.sixteenths - second;
  return notes.toSpliced(index, 1, { ...note, sixteenths: first }, { ...note, sixteenths: second });
}

/** The tune with one note and the next made one, as long as both, at the first one's key. A rest takes the key of the note it joins. */
export function joinNext(notes: readonly TuneNote[], index: number): TuneNote[] {
  const [note, next] = notes.slice(index, index + 2);
  if (note === undefined || next === undefined) return [...notes];
  const joined = {
    semitone: note.semitone ?? next.semitone,
    sixteenths: note.sixteenths + next.sixteenths,
  };
  return notes.toSpliced(index, 2, joined);
}

/** The tune without one of its notes. */
export function deleteNote(notes: readonly TuneNote[], index: number): TuneNote[] {
  return notes.toSpliced(index, 1);
}
