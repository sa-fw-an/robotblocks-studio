import type { PlannedNote } from './written-notes';

/** The beamed groups of a staff: the notes side by side that the score joins, with no rest between. A note alone keeps its flags. */
export function findBeams(notes: readonly PlannedNote[]): PlannedNote[][] {
  const groups: PlannedNote[][] = [];
  let current: PlannedNote[] = [];
  notes.forEach((note, index) => {
    const before = notes[index - 1];
    const isSounding = note.sounds.length > 0;
    const isJoined = before !== undefined && current.at(-1) === before;
    if (isSounding && isJoined && note.written.canJoinBeam === true) {
      current.push(note);
      return;
    }
    if (current.length > 1) groups.push(current);
    current = isSounding ? [note] : [];
  });
  if (current.length > 1) groups.push(current);
  return groups;
}

// On the middle line, or as far above as below, the stem goes down (Gould, "Behind Bars").
/** True when the stem of notes on these steps goes up: when their farthest note is below the middle line. */
export function isStemUp(steps: readonly number[], middle: number): boolean {
  const below = Math.max(0, ...steps.map((step) => middle - step));
  const above = Math.max(0, ...steps.map((step) => step - middle));
  return below > above;
}

/** Which way each note's stem points: a beamed group shares one direction, given by all its steps. */
export function stemDirections(
  notes: readonly PlannedNote[],
  beams: readonly PlannedNote[][],
  isUpFor: (steps: number[]) => boolean,
): Map<PlannedNote, boolean> {
  const directions = new Map<PlannedNote, boolean>();
  const beamed = new Set(beams.flat());
  const alone = notes.filter((note) => !beamed.has(note)).map((note) => [note]);
  for (const group of [...beams, ...alone]) {
    const isUp = isUpFor(group.flatMap((note) => note.sounds.map(({ step }) => step)));
    for (const note of group) directions.set(note, isUp);
  }
  return directions;
}
