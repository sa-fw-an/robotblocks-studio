import type { StepNote } from './part-segments';

function keyAndStep(stepNote: StepNote, step: number): string {
  return `${String(stepNote.note.key)} ${String(step)}`;
}

// The steps where a key ends and the same key starts again: a key struck again.
function restrikeSteps(notes: readonly StepNote[]): number[] {
  const ends = new Set(notes.map((stepNote) => keyAndStep(stepNote, stepNote.end)));
  const struckAgain = notes.filter((stepNote) => ends.has(keyAndStep(stepNote, stepNote.start)));
  return [...new Set(struckAgain.map((stepNote) => stepNote.start))];
}

// One voice can't sound a key twice at once, so a note that starts while an earlier note of its
// key still sounds can't stay.
function isSecondOfItsKey(notes: readonly StepNote[], index: number): boolean {
  const stepNote = notes[index];
  if (stepNote === undefined) return false;
  return notes.some(
    (other, otherIndex) =>
      otherIndex < index && other.note.key === stepNote.note.key && other.end > stepNote.start,
  );
}

// The notes a tie can't write in this voice: a note held across a step where a key is struck
// again (a tie there would hold the struck key too), and a second note of a key already sounding.
function notesToMove(notes: readonly StepNote[]): Set<StepNote> {
  const restrikes = restrikeSteps(notes);
  const isHeldAcrossRestrike = (stepNote: StepNote) =>
    restrikes.some((step) => stepNote.start < step && step < stepNote.end);
  return new Set(
    notes.filter(
      (stepNote, index) => isHeldAcrossRestrike(stepNote) || isSecondOfItsKey(notes, index),
    ),
  );
}

/** A part's notes (in start order) in voices, as sheet music splits them: each voice keeps every
 * note it can write with chords, rests and ties, and the rest move on to the next voice. */
export function splitVoices(notes: readonly StepNote[]): StepNote[][] {
  const voices: StepNote[][] = [];
  let left = [...notes];
  while (left.length > 0) {
    const moving = notesToMove(left);
    const kept = left.filter((stepNote) => !moving.has(stepNote));
    // A voice always keeps at least its first note, so every round makes a voice and this ends.
    const voice = new Set(kept.length > 0 ? kept : left.slice(0, 1));
    voices.push([...voice]);
    left = left.filter((stepNote) => !voice.has(stepNote));
  }
  return voices;
}
