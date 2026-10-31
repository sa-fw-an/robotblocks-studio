import type { ScoreKey, ScoreMeter, ScorePart } from '../score/services';
import { markAccidentals } from './accidentals';
import { findBeams, isStemUp } from './beams';
import { chooseClef, middleStep, staffRange } from './staff-layout';
import type { Clef, StaffRange } from './staff-layout';
import { findTies, findTuplets, planWrittenNotes } from './written-notes';
import type { PlannedNote } from './written-notes';

/** What a staff holds: pitches, the drum kit, or the other sounds on the percussion line. */
export type StaffKind = 'pitch' | 'drum' | 'line';

/** A staff written as sheet music, drawn by run time: its clef and the steps it shows, its notes and rests, and how they join (beams, ties, tuplets), with the key, meter and tempo it starts in. */
export type WrittenStaffPlan = {
  kind: StaffKind;
  clef: Clef;
  range: StaffRange;
  notes: PlannedNote[];
  beams: PlannedNote[][];
  stemUp: Map<PlannedNote, boolean>;
  ties: [PlannedNote, PlannedNote][];
  tuplets: PlannedNote[][];
  start: { key: ScoreKey; meter: ScoreMeter; tempo: number };
};

// Room above the staff for tuplet numbers and tempo marks, in steps.
const MARKS_ABOVE_STEPS = 6;
// On a grand staff, notes from middle C up are read against the treble staff's middle line.
const MIDDLE_C = 28;
const TREBLE_MIDDLE = 34;
const BASS_MIDDLE = 22;

// A drum kit staff has the five lines of a treble staff, E4 to F5, as drum music writes it.
function clefOf(kind: StaffKind, steps: readonly number[]): Clef {
  if (kind === 'pitch') return chooseClef(steps);
  return kind === 'drum' ? 'treble' : 'line';
}

function middleOf(clef: Clef, steps: readonly number[]): number {
  if (clef !== 'grand') return middleStep(clef);
  const average = steps.reduce((total, step) => total + step, 0) / steps.length;
  return average >= MIDDLE_C ? TREBLE_MIDDLE : BASS_MIDDLE;
}

// A beamed group shares one stem direction; drums in one voice have every stem up (Gould).
function stemDirections(
  kind: StaffKind,
  clef: Clef,
  notes: readonly PlannedNote[],
  beams: PlannedNote[][],
) {
  const directions = new Map<PlannedNote, boolean>();
  const groups = [
    ...beams,
    ...notes.filter((note) => !beams.flat().includes(note)).map((note) => [note]),
  ];
  for (const group of groups) {
    const steps = group.flatMap((note) => note.sounds.map(({ step }) => step));
    const isUp = kind !== 'pitch' || isStemUp(steps, middleOf(clef, steps));
    for (const note of group) directions.set(note, isUp);
  }
  return directions;
}

/** Plans one written part of a thread as a staff: pitches on a treble, bass or grand staff, the drum kit on a five-line staff, other sounds on the one-line percussion line. */
export function planWrittenStaff(
  part: ScorePart,
  kind: StaffKind,
  tempo: number,
): WrittenStaffPlan {
  const notes = planWrittenNotes(part);
  if (kind === 'pitch') markAccidentals(notes);
  const steps = notes.flatMap((note) => note.sounds.map(({ step }) => step));
  const clef = clefOf(kind, steps);
  const plain = staffRange(clef, steps);
  const beams = findBeams(notes);
  return {
    kind,
    clef,
    range: { ...plain, top: plain.top + MARKS_ABOVE_STEPS },
    notes,
    beams,
    stemUp: stemDirections(kind, clef, notes, beams),
    ties: findTies(notes),
    tuplets: findTuplets(notes),
    start: { key: part.key, meter: part.meter, tempo },
  };
}
