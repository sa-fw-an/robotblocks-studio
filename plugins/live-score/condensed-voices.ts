import { compareFractions, fractionToText } from '@rbs/plugin-api';
import { findBeams, isStemUp, stemDirections } from './beams';
import { doHeadsMeet, HEAD_WIDTH, placeChord } from './chord-places';
import type { ChordNote } from './chord-places';
import type { StaffRange } from './staff-layout';
import { findTuplets } from './written-notes';
import type { PlannedNote, PlannedSound } from './written-notes';

/** A part's notes on one staff of the condensed grand staff. A note keeps only its sounds on that staff, so a note on the other staff reads here as a rest. */
export type StaffPart = { thread: number; notes: PlannedNote[] };

/** One head of the condensed score: a sound, the part's own written note it is in, and the thread that played it. */
type CondensedHead = { thread: number; note: PlannedNote; sound: PlannedSound };

/** One voice of one bar on one staff: its notes (a chord when parts are merged), beams, stems and tuplets, how far right a note is moved, in pixels, and each note's heads. */
export type CondensedVoice = {
  notes: PlannedNote[];
  beams: PlannedNote[][];
  stemUp: Map<PlannedNote, boolean>;
  tuplets: PlannedNote[][];
  shifted: Map<PlannedNote, number>;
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

// The notes that rest on this staff stay in until the beams are found, so a rest breaks a beam.
function makeVoice(part: BarPart, isUp: boolean | undefined, middle: number, isShifted = false) {
  const beams = findBeams(part.notes);
  const notes = part.notes.filter(hasSounds);
  const tuplets = findTuplets(part.notes)
    .map((group) => group.filter(hasSounds))
    .filter((group) => group.length > 0);
  const heads = new Map(notes.map((note) => [note, part.headsOf(note)]));
  // Alone on its staff, a beamed group or a note points its stem by its farthest note from the middle line.
  const stemUp = stemDirections(notes, beams, (steps) => isUp ?? isStemUp(steps, middle));
  return {
    notes,
    beams,
    stemUp,
    tuplets,
    shifted: new Map(isShifted ? notes.map((note) => [note, HEAD_WIDTH]) : []),
    heads,
  };
}

// A group with one rhythm is one voice of chords; otherwise each part is its own voice, the later
// ones a head's width to the right, as a third voice is written (Gould, "Behind Bars").
function groupVoices(parts: readonly BarPart[], isUp: boolean, middle: number): CondensedVoice[] {
  if (parts.length === 0) return [];
  if (shareRhythm(parts)) return [makeVoice(mergeChords(parts), isUp, middle)];
  return parts.map((part, index) => makeVoice(part, isUp, middle, index > 0));
}

type VoiceNote = { voice: CondensedVoice; note: PlannedNote };

function chordNoteOf({ voice, note }: VoiceNote): ChordNote {
  const isUp = voice.stemUp.get(note) ?? true;
  return { sounds: note.sounds, isUp, shift: voice.shifted.get(note) ?? 0 };
}

// A unison of two values can't share a head, and notes a second apart can't stand in one column: the
// lower voice's note, with its beam, moves right until it is clear.
function shiftCloseNotes(
  upVoices: readonly CondensedVoice[],
  downVoice: CondensedVoice,
  range: StaffRange,
): void {
  const upNotes = upVoices.flatMap((voice) => voice.notes.map((note) => ({ voice, note })));
  const isInWay = (down: PlannedNote) =>
    upNotes.some(
      (up) =>
        compareFractions(up.note.place, down.place) === 0 &&
        doHeadsMeet(
          chordNoteOf(up),
          chordNoteOf({ voice: downVoice, note: down }),
          range,
          valueOf(up.note) === valueOf(down),
        ),
    );
  const beamed = new Set(downVoice.beams.flat());
  const alone = downVoice.notes.filter((note) => !beamed.has(note)).map((note) => [note]);
  for (const group of [...downVoice.beams, ...alone]) {
    while (group.some(isInWay)) {
      for (const note of group) {
        downVoice.shifted.set(note, (downVoice.shifted.get(note) ?? 0) + HEAD_WIDTH);
      }
    }
  }
}

// The higher half of the parts point their stems up, the lower half down: voice 1 up, voice 2 down.
function barVoices(parts: BarPart[], middle: number, range: StaffRange): CondensedVoice[] {
  if (parts.length === 1 && parts[0] !== undefined) return [makeVoice(parts[0], undefined, middle)];
  const ranked = parts.toSorted(
    (first, second) => averageStep(second.notes) - averageStep(first.notes),
  );
  const upCount = Math.ceil(ranked.length / 2);
  const upVoices = groupVoices(ranked.slice(0, upCount), true, middle);
  const downVoices = groupVoices(ranked.slice(upCount), false, middle);
  for (const voice of downVoices) shiftCloseNotes(upVoices, voice, range);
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

// Notes that start together are placed together, so no voice covers another.
function placeVoices(voices: readonly CondensedVoice[], range: StaffRange): void {
  const starts = new Map<string, ChordNote[]>();
  for (const voice of voices) {
    for (const note of voice.notes) {
      const start = `${String(note.bar)} ${fractionToText(note.place)}`;
      starts.set(start, [...(starts.get(start) ?? []), chordNoteOf({ voice, note })]);
    }
  }
  for (const together of starts.values()) placeChord(together, range);
}

/** The voices of one staff of the condensed grand staff, bar by bar, with their stems and every head's place; `middle` is the staff's middle line. */
export function planStaffVoices(
  parts: readonly StaffPart[],
  middle: number,
  range: StaffRange,
): CondensedVoice[] {
  const bars = new Set(parts.flatMap((part) => part.notes.filter(hasSounds).map(({ bar }) => bar)));
  const inOrder = [...bars].toSorted((first, second) => first - second);
  const voices = inOrder.flatMap((bar) => barVoices(partsInBar(parts, bar), middle, range));
  placeVoices(voices, range);
  return voices;
}
