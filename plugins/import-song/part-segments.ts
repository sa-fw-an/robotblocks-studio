import type { ImportedNote } from './services';
import { toSteps } from './song-steps';

/** A note counted in steps: the steps it starts and ends on. */
export type StepNote = { start: number; end: number; note: ImportedNote };

/** A stretch of a part where nothing starts or ends: the notes that sound all through it (none is a rest),
 * or in a drum part the hits that start it; which of them start with it; and the keys held on into the next. */
export type Segment = {
  from: number;
  to: number;
  notes: ImportedNote[];
  starts: ImportedNote[];
  heldKeys: number[];
};

/** The part's notes in steps, in start order. A note with no length is left out. */
export function stepNotes(notes: readonly ImportedNote[], perWholeNote: number): StepNote[] {
  return notes
    .map((note) => {
      const start = toSteps(note.start, perWholeNote);
      return { start, end: start + toSteps(note.length, perWholeNote), note };
    })
    .filter((stepNote) => stepNote.end > stepNote.start)
    .toSorted((first, second) => first.start - second.start);
}

// Every step where something starts or ends.
function findEdges(notes: readonly StepNote[], changeSteps: readonly number[]) {
  const end = notes.reduce((latest, note) => Math.max(latest, note.end), 0);
  const edges = new Set([0, end]);
  for (const note of notes) {
    edges.add(note.start);
    edges.add(note.end);
  }
  for (const step of changeSteps) if (step < end) edges.add(step);
  return [...edges].toSorted((first, second) => first - second);
}

function keysOf(notes: readonly StepNote[]): number[] {
  return [...new Set(notes.map((stepNote) => stepNote.note.key))];
}

/** The part cut into segments wherever a note starts or ends, or a tempo, meter or key changes.
 * `notes` are in start order. */
export function findSegments(
  notes: readonly StepNote[],
  changeSteps: readonly number[],
  isDrums: boolean,
): Segment[] {
  const edges = findEdges(notes, changeSteps);
  let sounding: StepNote[] = [];
  let next = 0;
  return edges.slice(0, -1).map((from, index) => {
    const to = edges[index + 1] ?? from;
    const starting: StepNote[] = [];
    // The notes are in start order, so the ones that start here are the next ones in line.
    for (let note = notes[next]; note !== undefined && note.start <= from; note = notes[next]) {
      starting.push(note);
      next += 1;
    }
    // A drum's recording plays to its end whatever the note's length, so a drum is never held.
    const starts = starting.map(({ note }) => note);
    if (isDrums) return { from, to, notes: starts, starts, heldKeys: [] };
    sounding = [...sounding.filter((note) => note.end > from), ...starting];
    const heldKeys = keysOf(sounding.filter((note) => note.end > to));
    return { from, to, notes: sounding.map(({ note }) => note), starts, heldKeys };
  });
}

/** Whether a tie can join two segments: some note sounds on across, and every key the two share
 * is such a note, so a key struck again is struck again, not held. */
export function isHeldAcross(before: Segment, after: Segment): boolean {
  const afterKeys = after.notes.map((note) => note.key);
  const sharedKeys = before.notes.map((note) => note.key).filter((key) => afterKeys.includes(key));
  return before.heldKeys.length > 0 && sharedKeys.every((key) => before.heldKeys.includes(key));
}
