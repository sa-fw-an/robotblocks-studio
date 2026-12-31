import type { ScoreKey, ScoreMeter, ScorePart } from '../score/services';
import { markAccidentals } from './accidentals';
import { findBeams, isStemUp, stemDirections } from './beams';
import { placeChord } from './chord-places';
import {
  BASS_MIDDLE,
  chooseClef,
  middleStep,
  MIDDLE_C,
  staffRange,
  TREBLE_MIDDLE,
} from './staff-layout';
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

/** Room above a staff for tuplet numbers and tempo marks, in steps. */
export const MARKS_ABOVE_STEPS = 6;

// A drum kit staff has the five lines of a treble staff, E4 to F5, as drum music writes it.
function clefOf(kind: StaffKind, steps: readonly number[]): Clef {
  if (kind === 'pitch') return chooseClef(steps);
  return kind === 'drum' ? 'treble' : 'line';
}

// On a grand staff, notes from middle C up are read against the treble staff's middle line.
function middleOf(clef: Clef, steps: readonly number[]): number {
  if (clef !== 'grand') return middleStep(clef);
  const average = steps.reduce((total, step) => total + step, 0) / steps.length;
  return average >= MIDDLE_C ? TREBLE_MIDDLE : BASS_MIDDLE;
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
  // Drums in one voice have every stem up (Gould).
  const isUpFor = (group: number[]) => kind !== 'pitch' || isStemUp(group, middleOf(clef, group));
  const range = { ...plain, top: plain.top + MARKS_ABOVE_STEPS };
  const stemUp = stemDirections(notes, beams, isUpFor);
  if (kind === 'pitch') {
    for (const note of notes) {
      placeChord([{ sounds: note.sounds, isUp: stemUp.get(note) ?? true, shift: 0 }], range);
    }
  }
  return {
    kind,
    clef,
    range,
    notes,
    beams,
    stemUp,
    ties: findTies(notes),
    tuplets: findTuplets(notes),
    start: { key: part.key, meter: part.meter, tempo },
  };
}
