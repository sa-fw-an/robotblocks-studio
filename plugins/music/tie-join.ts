import { addFractions } from '@rbs/plugin-api';
import type { PlannedNote } from './memory';

function isSameList<Item>(first: readonly Item[], second: readonly Item[]): boolean {
  return first.length === second.length && first.every((item, index) => item === second[index]);
}

// Two notes tie when their pitches match, whatever else differs, like volume or drums.
function hasSamePitches(first: PlannedNote, second: PlannedNote): boolean {
  return (
    first.neighbour === null &&
    second.neighbour === null &&
    first.pitches.length > 0 &&
    isSameList(
      first.pitches.map((pitch) => pitch.hz),
      second.pitches.map((pitch) => pitch.hz),
    )
  );
}

// The first note is held back, and the pair plays the pair when the second comes, so the joined note sounds like the second, with both notes' drums.
function join(first: PlannedNote, second: PlannedNote): PlannedNote {
  return {
    ...second,
    drums: [...new Set([...first.drums, ...second.drums])],
    start: first.start,
    soundLength: second.start - first.start + second.soundLength,
    wholeNotesBefore: first.wholeNotesBefore,
    noteValue: addFractions(first.noteValue, second.noteValue),
    helperStarts: [...first.helperStarts, ...second.helperStarts],
  };
}

/** Joins each run of back-to-back notes with the same pitches into one longer note, as `tie` does (11 §5.5). */
export function joinTiedNotes(notes: readonly PlannedNote[]): PlannedNote[] {
  const joined: PlannedNote[] = [];
  for (const note of notes) {
    const last = joined.at(-1);
    if (last !== undefined && last.end === note.start && hasSamePitches(last, note)) {
      joined[joined.length - 1] = join(last, note);
    } else {
      joined.push(note);
    }
  }
  return joined;
}
