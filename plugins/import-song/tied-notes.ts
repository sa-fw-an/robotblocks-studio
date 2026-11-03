import { addFractions, fractionToText } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { ImportedNote, ImportedSong } from './services';

function placeOf(key: number, start: Fraction): string {
  return `${String(key)} ${fractionToText(start)}`;
}

// Each note by its key and start, so the note a tie goes into is found at once.
function notesByPlace(notes: readonly ImportedNote[]): Map<string, ImportedNote[]> {
  const byPlace = new Map<string, ImportedNote[]>();
  for (const note of notes) {
    const place = placeOf(note.key, note.start);
    byPlace.set(place, [...(byPlace.get(place) ?? []), note]);
  }
  return byPlace;
}

function compareStarts(first: ImportedNote, second: ImportedNote): number {
  return first.start.top * second.start.bottom - second.start.top * first.start.bottom;
}

// A tied note and the notes it ties into, one after another, as one note. A tie into nothing ends there.
function joinFrom(
  first: ImportedNote,
  byPlace: Map<string, ImportedNote[]>,
  joined: Set<ImportedNote>,
): ImportedNote {
  let length = first.length;
  let last = first;
  while (last.isTiedToNext === true) {
    const end = addFractions(last.start, last.length);
    const next = byPlace.get(placeOf(last.key, end))?.find((note) => !joined.has(note));
    if (next === undefined) break;
    joined.add(next);
    length = addFractions(length, next.length);
    last = next;
  }
  return { ...first, length, isTiedToNext: false };
}

function joinPartTies(notes: readonly ImportedNote[]): ImportedNote[] {
  const byPlace = notesByPlace(notes);
  const joined = new Set<ImportedNote>();
  const whole: ImportedNote[] = [];
  // In start order, so a tie's first note is met before the notes it ties into.
  for (const note of notes.toSorted(compareStarts)) {
    if (joined.has(note)) continue;
    whole.push(joinFrom(note, byPlace, joined));
  }
  return whole;
}

/** The song with every tie joined: a tied note and the note of its key that starts as it ends become
 * one long note, so a tie across a bar line, or across a repeat, is held once. */
export function joinTies(song: ImportedSong): ImportedSong {
  return {
    changes: song.changes,
    parts: song.parts.map((part) => ({ ...part, notes: joinPartTies(part.notes) })),
  };
}
