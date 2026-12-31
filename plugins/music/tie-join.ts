import { addFractions } from '@rbs/plugin-api';
import type { BlockId } from '@rbs/plugin-api';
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

// A drum both notes play is played once, from the first note.
function joinDrums(first: PlannedNote, second: PlannedNote): PlannedNote['drums'] {
  const isNew = (drum: string) => !first.drums.some((kept) => kept.drum === drum);
  return [...first.drums, ...second.drums.filter(({ drum }) => isNew(drum))];
}

function blocksOfPitch(note: PlannedNote, index: number): BlockId[] {
  const tied = note.tiedPitchBlocks[index];
  if (tied !== undefined) return tied;
  const pitch = note.pitches[index];
  return pitch === undefined ? [] : [pitch.block];
}

// Each pitch keeps the block that gave it in every note joined, so a tool can change them all at once.
function joinPitchBlocks(first: PlannedNote, second: PlannedNote): BlockId[][] {
  return [...second.pitches.keys()].map((index) => [
    ...blocksOfPitch(first, index),
    ...blocksOfPitch(second, index),
  ]);
}

// The joined note starts with the first note but sounds like the second, with both notes' drums at their own volumes.
function join(first: PlannedNote, second: PlannedNote): PlannedNote {
  return {
    ...second,
    drums: joinDrums(first, second),
    drumVolumes: { ...second.drumVolumes, ...first.drumVolumes },
    tiedPitchBlocks: joinPitchBlocks(first, second),
    start: first.start,
    soundLength: second.start - first.start + second.soundLength,
    wholeNotesBefore: first.wholeNotesBefore,
    noteValue: addFractions(first.noteValue, second.noteValue),
    helperStarts: [...first.helperStarts, ...second.helperStarts],
    moves: [...first.moves, ...second.moves],
  };
}

// Notes of the same pitches join into one longer note, which sheet music writes as one note.
function joinSamePitches(notes: readonly PlannedNote[]): PlannedNote[] {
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

// A pitch holds on only from a plain note that ends right where this one starts.
function pitchesHeldFrom(before: PlannedNote | undefined, note: PlannedNote): number[] {
  if (before === undefined || before.end !== note.start) return [];
  if (before.neighbour !== null || note.neighbour !== null) return [];
  const hzBefore = before.pitches.map((pitch) => pitch.hz);
  return note.pitches.map((pitch) => pitch.hz).filter((hz) => hzBefore.includes(hz));
}

// A held pitch continues the same pitch of the note before, and of every note that one held it from.
function blocksHeldFrom(before: PlannedNote, hz: number): BlockId[] {
  const index = before.pitches.findIndex((pitch) => pitch.hz === hz);
  return [...(before.heldFromBlocks[index] ?? []), ...blocksOfPitch(before, index)];
}

function holdFrom(before: PlannedNote | undefined, note: PlannedNote): PlannedNote {
  const heldPitches = pitchesHeldFrom(before, note);
  if (before === undefined || heldPitches.length === 0) return { ...note, heldPitches };
  const heldFromBlocks = note.pitches.map((pitch) =>
    heldPitches.includes(pitch.hz) ? blocksHeldFrom(before, pitch.hz) : [],
  );
  return { ...note, heldPitches, heldFromBlocks };
}

/** Joins back-to-back notes with the same pitches into one longer note, as `tie` does, then holds
 * each pitch a note shares with the note right before it, like a tie on one note of a chord. */
export function joinTiedNotes(notes: readonly PlannedNote[]): PlannedNote[] {
  const held: PlannedNote[] = [];
  for (const note of joinSamePitches(notes)) held.push(holdFrom(held.at(-1), note));
  return held;
}
