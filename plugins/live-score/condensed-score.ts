import { compareFractions, fractionToText } from '@rbs/plugin-api';
import type { HeardScore, ScorePart } from '../score/services';
import { markAccidentals, tieEndSounds } from './accidentals';
import { planStaffVoices } from './condensed-voices';
import type { CondensedVoice, StaffPart } from './condensed-voices';
import { BASS_MIDDLE, MIDDLE_C, staffRange, TREBLE_MIDDLE } from './staff-layout';
import { findTies, planWrittenNotes } from './written-notes';
import type { PlannedNote, PlannedSound } from './written-notes';
import { MARKS_ABOVE_STEPS } from './written-staff-plan';
import type { WrittenStaffPlan } from './written-staff-plan';

/** The lowest step on the treble staff of the condensed grand staff: middle C, C4. Lower notes go on the bass staff, the usual split of piano music. */
export const TREBLE_LOWEST_STEP = MIDDLE_C;

/** One thread's music as the `score` service wrote it. */
export type CondensedInput = { thread: number; written: HeardScore };

/** Every pitched part on one grand staff: an empty plan with its range and opening marks, the first part's notes for the key, meter and tempo changes, the ties of each part with their stems, and the voices. */
export type CondensedGrandStaff = {
  plan: WrittenStaffPlan;
  firstNotes: PlannedNote[];
  ties: [PlannedNote, PlannedNote][];
  tieStems: Map<PlannedNote, boolean>;
  voices: CondensedVoice[];
};

/** The condensed score: unavailable when the parts' bars don't line up; else the grand staff, if any part has pitches, and the threads with drums, which keep their own staves. */
export type CondensedScore =
  | { isAvailable: false }
  | { isAvailable: true; grand?: CondensedGrandStaff; drumThreads: CondensedInput[] };

type PitchedPart = { thread: number; part: ScorePart; notes: PlannedNote[]; tempo: number };

function metersByBar(notes: readonly PlannedNote[]): Map<number, string> {
  const meters = new Map<number, string>();
  for (const { bar, meter } of notes) {
    meters.set(bar, `${String(meter.beatsPerBar)} ${fractionToText(meter.beatValue)}`);
  }
  return meters;
}

function pickupText(part: ScorePart): string {
  return part.pickup === undefined ? 'none' : fractionToText(part.pickup);
}

// Parts share bar lines only with one pickup and, in every bar both play in, one meter.
function doBarsLineUp(parts: readonly PitchedPart[]): boolean {
  const [first, ...others] = parts;
  if (first === undefined) return true;
  const firstMeters = metersByBar(first.notes);
  const isFirstMeter = ([bar, meter]: [number, string]) =>
    (firstMeters.get(bar) ?? meter) === meter;
  return others.every(
    (other) =>
      pickupText(other.part) === pickupText(first.part) &&
      [...metersByBar(other.notes)].every(isFirstMeter),
  );
}

function isOnTreble(sound: PlannedSound): boolean {
  return sound.step >= TREBLE_LOWEST_STEP;
}

function staffPartsOf(parts: readonly PitchedPart[], isTreble: boolean): StaffPart[] {
  return parts.map(({ thread, notes }) => ({
    thread,
    notes: notes.map((note) => ({
      ...note,
      sounds: note.sounds.filter((sound) => isOnTreble(sound) === isTreble),
    })),
  }));
}

// Accidentals last to the end of the bar on the staff, whichever part wrote them; ties stay in their own part.
function markStaffAccidentals(parts: readonly StaffPart[]): void {
  const tieEnds = new Set(parts.flatMap((part) => [...tieEndSounds(part.notes)]));
  const inTime = parts
    .flatMap((part) => part.notes)
    .toSorted(
      (first, second) => first.bar - second.bar || compareFractions(first.place, second.place),
    );
  markAccidentals(inTime, tieEnds);
}

// A tie curves away from the stem of the voice its note is in.
function stemsOfParts(voices: readonly CondensedVoice[]): Map<PlannedNote, boolean> {
  const stems = new Map<PlannedNote, boolean>();
  for (const voice of voices) {
    for (const [note, heads] of voice.heads) {
      for (const head of heads) stems.set(head.note, voice.stemUp.get(note) ?? true);
    }
  }
  return stems;
}

function planGrandStaff(parts: readonly PitchedPart[], first: PitchedPart): CondensedGrandStaff {
  const treble = staffPartsOf(parts, true);
  const bass = staffPartsOf(parts, false);
  markStaffAccidentals(treble);
  markStaffAccidentals(bass);
  const steps = parts.flatMap((part) =>
    part.notes.flatMap((note) => note.sounds.map(({ step }) => step)),
  );
  const plain = staffRange('grand', steps);
  const range = { ...plain, top: plain.top + MARKS_ABOVE_STEPS };
  const voices = [
    ...planStaffVoices(treble, TREBLE_MIDDLE, range),
    ...planStaffVoices(bass, BASS_MIDDLE, range),
  ];
  const { key, meter } = first.part;
  const plan: WrittenStaffPlan = {
    kind: 'pitch',
    clef: 'grand',
    range,
    notes: [],
    beams: [],
    stemUp: new Map(),
    ties: [],
    tuplets: [],
    start: { key, meter, tempo: first.tempo },
  };
  const ties = [...treble, ...bass].flatMap((part) => findTies(part.notes));
  return { plan, firstNotes: first.notes, ties, tieStems: stemsOfParts(voices), voices };
}

/** Every pitched part on one grand staff, a reduction: notes from middle C up on the treble staff, the rest on the bass staff, the key, meter and tempo from the first part. */
export function planCondensedScore(threads: readonly CondensedInput[]): CondensedScore {
  const parts = threads.flatMap(({ thread, written }) => {
    const part = written.pitch;
    if (part === undefined) return [];
    return [{ thread, part, notes: planWrittenNotes(part), tempo: written.tempo }];
  });
  if (!doBarsLineUp(parts)) return { isAvailable: false };
  const drumThreads = threads.filter(
    ({ written }) => written.kit !== undefined || written.line !== undefined,
  );
  const first = parts[0];
  if (first === undefined) return { isAvailable: true, drumThreads };
  return { isAvailable: true, grand: planGrandStaff(parts, first), drumThreads };
}
