import { compareFractions, fractionToText } from '@rbs/plugin-api';
import { findBeams, isStemUp } from './beams';
import { findTuplets } from './written-notes';
import type { PlannedNote, PlannedSound } from './written-notes';

/** A part's notes on one staff of the condensed grand staff. A note keeps only its sounds on that staff, so a note on the other staff reads here as a rest. */
export type StaffPart = { thread: number; notes: PlannedNote[] };

/** One head of the condensed score: a sound, the part's own written note it is in, and the thread that played it. */
type CondensedHead = { thread: number; note: PlannedNote; sound: PlannedSound };

/** One voice of one bar on one staff: its notes (a chord when parts are merged), beams, stems and tuplets, the notes moved right a head's width, and each note's heads. */
export type CondensedVoice = {
  notes: PlannedNote[];
  beams: PlannedNote[][];
  stemUp: Map<PlannedNote, boolean>;
  tuplets: PlannedNote[][];
  shifted: Set<PlannedNote>;
  heads: Map<PlannedNote, CondensedHead[]>;
};

/** A part's notes in one bar, and whose they are; a merged group gives each note the heads of every part in it. */
type BarPart = { notes: PlannedNote[]; headsOf: (note: PlannedNote) => CondensedHead[] };

function hasSounds(note: PlannedNote): boolean {
  return note.sounds.length > 0;
}

function averageStep(notes: readonly PlannedNote[]): number {
  const steps = notes.flatMap((note) => note.sounds.map(({ step }) => step));
  return steps.reduce((total, step) => total + step, 0) / steps.length;
}

function barPartOf(thread: number, notes: PlannedNote[]): BarPart {
  return { notes, headsOf: (note) => note.sounds.map((sound) => ({ thread, note, sound })) };
}

// A written value with its dots and tuplet, like "1/8 1 3".
function valueOf(note: PlannedNote): string {
  const { value, dots, tuplet } = note.written;
  return `${fractionToText(value)} ${String(dots)} ${String(tuplet?.actual)}`;
}

// Two notes have one rhythm when they start at one place with one written value.
function rhythmOf(note: PlannedNote): string {
  return `${fractionToText(note.place)} ${valueOf(note)}`;
}

function shareRhythm(parts: readonly BarPart[]): boolean {
  const first = parts[0]?.notes.map(rhythmOf).join('|');
  return parts.every((part) => part.notes.map(rhythmOf).join('|') === first);
}

// Parts with one rhythm become one voice of chords, each head still the part's own.
function mergeChords(parts: readonly BarPart[]): BarPart {
  const heads = new Map<PlannedNote, CondensedHead[]>();
  const notes = (parts[0]?.notes ?? []).map((note, index) => {
    const together = parts.map((part) => ({ part, note: part.notes[index] ?? note }));
    const chord = { ...note, sounds: together.flatMap((each) => each.note.sounds) };
    heads.set(
      chord,
      together.flatMap((each) => each.part.headsOf(each.note)),
    );
    return chord;
  });
  return { notes, headsOf: (note) => heads.get(note) ?? [] };
}

// Alone on its staff, a beamed group or a note points its stem by its farthest note from the middle line.
function stemsOf(
  notes: PlannedNote[],
  beams: PlannedNote[][],
  isUp: boolean | undefined,
  middle: number,
) {
  const stemUp = new Map<PlannedNote, boolean>();
  const beamed = new Set(beams.flat());
  const groups = [...beams, ...notes.filter((note) => !beamed.has(note)).map((note) => [note])];
  for (const group of groups) {
    const steps = group.flatMap((note) => note.sounds.map(({ step }) => step));
    const isGroupUp = isUp ?? isStemUp(steps, middle);
    for (const note of group) stemUp.set(note, isGroupUp);
  }
  return stemUp;
}

// The notes that rest on this staff stay in until the beams are found, so a rest breaks a beam.
function makeVoice(part: BarPart, isUp: boolean | undefined, middle: number, isShifted = false) {
  const beams = findBeams(part.notes);
  const notes = part.notes.filter(hasSounds);
  const tuplets = findTuplets(part.notes)
    .map((group) => group.filter(hasSounds))
    .filter((group) => group.length > 0);
  const heads = new Map(notes.map((note) => [note, part.headsOf(note)]));
  const stemUp = stemsOf(notes, beams, isUp, middle);
  return { notes, beams, stemUp, tuplets, shifted: new Set(isShifted ? notes : []), heads };
}

// A group with one rhythm is one voice of chords; otherwise each part is its own voice, the later
// ones a head's width to the right, as a third voice is written (Gould, "Behind Bars").
function groupVoices(parts: readonly BarPart[], isUp: boolean, middle: number): CondensedVoice[] {
  if (parts.length === 0) return [];
  if (shareRhythm(parts)) return [makeVoice(mergeChords(parts), isUp, middle)];
  return parts.map((part, index) => makeVoice(part, isUp, middle, index > 0));
}

// A unison of two values can't share a head: the lower voice's note, with its beam, moves right.
function shiftUnisons(upVoices: readonly CondensedVoice[], downVoice: CondensedVoice): void {
  const upNotes = upVoices.flatMap((voice) => voice.notes);
  for (const note of downVoice.notes) {
    const steps = note.sounds.map(({ step }) => step);
    const unison = upNotes.find(
      (up) =>
        compareFractions(up.place, note.place) === 0 &&
        up.sounds.some(({ step }) => steps.includes(step)),
    );
    if (unison === undefined || valueOf(unison) === valueOf(note)) continue;
    const beam = downVoice.beams.find((group) => group.includes(note)) ?? [note];
    for (const moved of beam) downVoice.shifted.add(moved);
  }
}

// The higher half of the parts point their stems up, the lower half down: voice 1 up, voice 2 down.
function barVoices(parts: BarPart[], middle: number): CondensedVoice[] {
  if (parts.length === 1 && parts[0] !== undefined) return [makeVoice(parts[0], undefined, middle)];
  const ranked = parts.toSorted(
    (first, second) => averageStep(second.notes) - averageStep(first.notes),
  );
  const upCount = Math.ceil(ranked.length / 2);
  const upVoices = groupVoices(ranked.slice(0, upCount), true, middle);
  const downVoices = groupVoices(ranked.slice(upCount), false, middle);
  for (const voice of downVoices) shiftUnisons(upVoices, voice);
  return [...upVoices, ...downVoices];
}

// The parts that sound on this staff in a bar, with all their notes of that bar.
function partsInBar(parts: readonly StaffPart[], bar: number): BarPart[] {
  return parts
    .map((part) =>
      barPartOf(
        part.thread,
        part.notes.filter((note) => note.bar === bar),
      ),
    )
    .filter((part) => part.notes.some(hasSounds));
}

/** The voices of one staff of the condensed grand staff, bar by bar, with their stems; `middle` is the staff's middle line. */
export function planStaffVoices(parts: readonly StaffPart[], middle: number): CondensedVoice[] {
  const bars = new Set(parts.flatMap((part) => part.notes.filter(hasSounds).map(({ bar }) => bar)));
  const inOrder = [...bars].toSorted((first, second) => first - second);
  return inOrder.flatMap((bar) => barVoices(partsInBar(parts, bar), middle));
}
