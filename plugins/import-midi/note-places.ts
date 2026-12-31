import {
  exactSteps,
  fineStepOf,
  isWrittenRhythm,
  SIXTEENTH_STEPS,
  SIXTY_FOURTH_STEPS,
  wideStepOf,
} from './grid-steps';
import type { MidiPart } from './midi-parts';

// How far from an end, in steps, to look for the start of a later note.
const NEAR_OFFSETS = [0, -1, 1, -2, 2, -3, 3];
// Real music sounds a few dozen notes at once. Each note more can need a Start stack of its own.
const MOST_AT_ONCE = 1000;

/** The steps a note starts and ends on. */
export type NotePlace = { start: number; end: number };

// Each start goes to the 1/16 grid, and each note lasts at least a 1/16 note.
function widePlaces(part: MidiPart, ticksPerQuarter: number): NotePlace[] {
  return part.notes.map((note) => {
    const start = wideStepOf(note.start, ticksPerQuarter);
    const end = Math.max(wideStepOf(note.end, ticksPerQuarter), start + SIXTEENTH_STEPS);
    return { start, end };
  });
}

// The start of a later note this end is close to, nearest first: files often end each note a little early.
function startNear(end: number, noteStart: number, starts: ReadonlySet<number>) {
  const nearest = Math.round(end);
  const steps = NEAR_OFFSETS.map((offset) => nearest + offset).filter(
    (step) => step > noteStart && starts.has(step) && Math.abs(step - end) < SIXTY_FOURTH_STEPS,
  );
  return steps.toSorted((first, second) => Math.abs(first - end) - Math.abs(second - end))[0];
}

// A note ends where the next one starts when it is close; a short note keeps its length on the fine
// grid; any other end goes to the 1/16 grid. A drum rings on, so a short drum note says nothing.
function finePlaces(part: MidiPart, ticksPerQuarter: number): NotePlace[] {
  const stepOf = (tick: number) =>
    fineStepOf(tick, ticksPerQuarter) ?? wideStepOf(tick, ticksPerQuarter);
  const starts = part.notes.map((note) => stepOf(note.start));
  const lines = [...new Set(starts)].toSorted((first, second) => first - second);
  const lineSet = new Set(lines);
  const nextLine = new Map(lines.map((line, index) => [line, lines[index + 1] ?? Infinity]));
  return part.notes.map((note, index) => {
    const start = starts[index] ?? 0;
    const joined = startNear(exactSteps(note.end, ticksPerQuarter), start, lineSet);
    if (joined !== undefined) return { start, end: joined };
    const end = stepOf(note.end);
    const isShort = end > start && end < start + SIXTEENTH_STEPS;
    if (isShort && !part.isDrum) return { start, end };
    const shortest = Math.min(start + SIXTEENTH_STEPS, nextLine.get(start) ?? Infinity);
    return { start, end: Math.max(wideStepOf(note.end, ticksPerQuarter), shortest) };
  });
}

/** Where each note of a part goes: on the fine grid when the part's rhythm is written, else on the 1/16 grid. */
export function placeNotes(part: MidiPart, ticksPerQuarter: number): NotePlace[] {
  const starts = part.notes.map((note) => note.start);
  return isWrittenRhythm(starts, ticksPerQuarter)
    ? finePlaces(part, ticksPerQuarter)
    : widePlaces(part, ticksPerQuarter);
}

/** Whether more notes sound at once than any music has, as only a broken file's do. */
export function hasTooManyAtOnce(places: readonly NotePlace[]): boolean {
  const starts = places.map((place) => place.start).toSorted((first, second) => first - second);
  const ends = places.map((place) => place.end).toSorted((first, second) => first - second);
  let endedCount = 0;
  return starts.some((start, index) => {
    while ((ends[endedCount] ?? Infinity) <= start) endedCount += 1;
    return index + 1 - endedCount > MOST_AT_ONCE;
  });
}
