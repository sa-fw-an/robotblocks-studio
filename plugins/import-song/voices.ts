import type { StepNote } from './part-segments';

function keyAndStep(stepNote: StepNote, step: number): string {
  return `${String(stepNote.note.key)} ${String(step)}`;
}

// The steps where a key ends and the same key starts again: a key struck again. In order.
function restrikeSteps(notes: readonly StepNote[]): number[] {
  const ends = new Set(notes.map((stepNote) => keyAndStep(stepNote, stepNote.end)));
  const struckAgain = notes.filter((stepNote) => ends.has(keyAndStep(stepNote, stepNote.start)));
  return [...new Set(struckAgain.map((stepNote) => stepNote.start))];
}

// The notes a tie can't write in this voice: a note held across a step where a key is struck
// again (a tie there would hold the struck key too), and a second note of a key already sounding.
function notesToMove(notes: readonly StepNote[]): Set<StepNote> {
  const restrikes = restrikeSteps(notes);
  // Both lists are in start order, so one walk is enough, even for a very long part.
  let nextRestrike = 0;
  const latestEnds = new Map<number, number>();
  const moving = new Set<StepNote>();
  for (const stepNote of notes) {
    const { start, end } = stepNote;
    const { key } = stepNote.note;
    while ((restrikes[nextRestrike] ?? Infinity) <= start) nextRestrike += 1;
    const isHeldAcrossRestrike = (restrikes[nextRestrike] ?? Infinity) < end;
    const latestEnd = latestEnds.get(key) ?? 0;
    if (isHeldAcrossRestrike || latestEnd > start) moving.add(stepNote);
    latestEnds.set(key, Math.max(latestEnd, end));
  }
  return moving;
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
