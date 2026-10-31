import type { LiveNote } from './live-score';
import { noteHead } from './note-heads';
import type { NoteHead } from './note-heads';
import { readPitch } from './read-pitch';
import type { StaffPitch } from './read-pitch';
import { chooseClef, middleStep, staffRange, staffStep } from './staff-layout';
import type { Clef, StaffRange } from './staff-layout';

/** One pitch of a note on the staff: its text, block and hertz from the message, how it is written, and its step. */
export type PlannedPitch = {
  text: string;
  block: string;
  hz?: number;
  pitch: StaffPitch;
  step: number;
};

/** One note on the staff: its pitches, its head, and which way its stem points. */
export type PlannedChord = {
  note: LiveNote;
  pitches: PlannedPitch[];
  head: NoteHead;
  isStemUp: boolean;
};

/** A thread's pitch staff: its clef, the steps it shows, and its notes in time order. */
export type PitchStaffPlan = { clef: Clef; range: StaffRange; chords: PlannedChord[] };

// A pitch that is no name or hertz, which music never sends, is left off.
function plannedPitches(note: LiveNote): PlannedPitch[] {
  return note.pitches.flatMap(({ text, block, hz }) => {
    const pitch = readPitch(text);
    return pitch === undefined ? [] : [{ text, block, hz, pitch, step: staffStep(pitch) }];
  });
}

function averageStep(pitches: readonly PlannedPitch[]): number {
  return pitches.reduce((total, { step }) => total + step, 0) / pitches.length;
}

/** Lays out a thread's notes with pitches on one staff; undefined when none has a pitch, so no staff shows. */
export function planPitchStaff(notes: readonly LiveNote[]): PitchStaffPlan | undefined {
  const withPitches = notes
    .map((note) => ({ note, pitches: plannedPitches(note) }))
    .filter(({ pitches }) => pitches.length > 0);
  if (withPitches.length === 0) return undefined;
  const steps = withPitches.flatMap(({ pitches }) => pitches.map(({ step }) => step));
  const clef = chooseClef(steps);
  const chords = withPitches.map(({ note, pitches }) => ({
    note,
    pitches,
    head: noteHead(note.noteValue),
    isStemUp: averageStep(pitches) < middleStep(clef),
  }));
  return { clef, range: staffRange(clef, steps), chords };
}
