import { addFractions } from '@rbs/plugin-api';
import type { PlannedNote } from './memory';

function isSameList<Item>(first: readonly Item[], second: readonly Item[]): boolean {
  return first.length === second.length && first.every((item, index) => item === second[index]);
}

function soundsTheSame(first: PlannedNote, second: PlannedNote): boolean {
  return (
    first.instrument === second.instrument &&
    isSameList(
      first.pitches.map((pitch) => pitch.hz),
      second.pitches.map((pitch) => pitch.hz),
    ) &&
    isSameList(first.drums, second.drums)
  );
}

function join(first: PlannedNote, second: PlannedNote): PlannedNote {
  return {
    ...first,
    end: second.end,
    soundLength: second.start - first.start + second.soundLength,
    noteValue: addFractions(first.noteValue, second.noteValue),
    helperStarts: [...first.helperStarts, ...second.helperStarts],
  };
}

/** Joins each run of back-to-back notes that sound the same into one longer note, as `tie` does (11 §5.5). */
export function joinTiedNotes(notes: readonly PlannedNote[]): PlannedNote[] {
  const joined: PlannedNote[] = [];
  for (const note of notes) {
    const last = joined.at(-1);
    if (last !== undefined && last.end === note.start && soundsTheSame(last, note)) {
      joined[joined.length - 1] = join(last, note);
    } else {
      joined.push(note);
    }
  }
  return joined;
}
