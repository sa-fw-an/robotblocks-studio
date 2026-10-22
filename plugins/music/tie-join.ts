import { addFractions } from '@rbs/plugin-api';
import type { SoundEffect } from '../sound/services';
import type { PlannedNote } from './memory';

function isSameList<Item>(first: readonly Item[], second: readonly Item[]): boolean {
  return first.length === second.length && first.every((item, index) => item === second[index]);
}

// Effects and drum volumes are flat records of plain values, so the same fields and values mean the same.
function isSameRecord(first: object, second: object): boolean {
  return isSameList(Object.entries(first).flat(), Object.entries(second).flat());
}

function isSameEffects(first: readonly SoundEffect[], second: readonly SoundEffect[]): boolean {
  return (
    first.length === second.length &&
    first.every((effect, index) => {
      const other = second[index];
      return other !== undefined && isSameRecord(effect, other);
    })
  );
}

function soundsTheSame(first: PlannedNote, second: PlannedNote): boolean {
  return (
    first.neighbour === null &&
    second.neighbour === null &&
    first.instrument === second.instrument &&
    first.volume === second.volume &&
    first.pan === second.pan &&
    isSameEffects(first.effects, second.effects) &&
    isSameRecord(first.drumVolumes, second.drumVolumes) &&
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
