import {
  addFractions,
  divideFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type {
  ScoreDrum,
  ScoreKey,
  ScoreMeter,
  ScorePart,
  ScorePitch,
  WrittenNote,
} from '../score/services';
import { barLengthOf } from './bars';
import { LETTERS } from './read-pitch';

const LETTERS_PER_OCTAVE = 7;

/** Where a chord's sound is drawn when it is not alone, in pixels from the note's x: its head, its accidental, its dots and the step they are on.
 * `reach` is the whole chord's: its outer heads, and how much further left than usual its accidentals go. */
type ChordPlace = {
  headX?: number;
  signX?: number;
  dotX?: number;
  dotStep?: number;
  reach?: { left: number; right: number; signs: number };
};

/** One sound of a written note on its staff: its step (C4 is 28), the block that gave it, whether it is tied to the next note,
 * its pitch or drum, and the accidental drawn before it, if any. */
export type PlannedSound = {
  step: number;
  block: string;
  isTiedOn: boolean;
  pitch?: ScorePitch;
  drum?: ScoreDrum;
  sign?: number;
} & ChordPlace;

/** One written note or rest, at its run time: its bar (from 1), where it starts in that bar in whole notes, the key and meter it is in, and its sounds (none for a rest). */
export type PlannedNote = {
  written: WrittenNote;
  at: number;
  seconds: number;
  bar: number;
  place: Fraction;
  key: ScoreKey;
  meter: ScoreMeter;
  sounds: PlannedSound[];
};

/** The step a letter and octave sit on, counted in letters from C0, as a staff counts them. */
export function letterStep(letter: string, octave: number): number {
  return octave * LETTERS_PER_OCTAVE + LETTERS.indexOf(letter);
}

// A whole note tied on ties every sound; a chord's pitch tied on its own ties only that pitch.
function soundsOf(written: WrittenNote): PlannedSound[] {
  const blocks = written.source;
  const pitches = written.pitches.map((pitch, index) => ({
    step: letterStep(pitch.step, pitch.octave),
    block: blocks?.pitchBlocks[index] ?? '',
    isTiedOn: written.isTiedToNext || written.tiedPitches?.includes(index) === true,
    pitch,
  }));
  const drums = written.drums.map((drum, index) => ({
    step: letterStep(drum.step, drum.octave),
    block: blocks?.drumBlocks[index] ?? '',
    isTiedOn: written.isTiedToNext,
    drum,
  }));
  return [...pitches, ...drums];
}

// A pickup is the end of a bar, so its first note starts that far before the bar's end.
function firstPlace(part: ScorePart): Fraction {
  const { pickup, meter } = part;
  if (pickup === undefined) return makeFraction(0, 1);
  return subtractFractions(barLengthOf(meter), pickup);
}

// The score keeps a tuplet whole in the bar it starts in, so a measure can run on past its bar into the next ones.
/** How many bars on the next measure starts, and how far into its bar; a bar cut short by a meter change is one bar. */
function nextMeasureStart(end: Fraction, meter: ScoreMeter): { bars: number; place: Fraction } {
  const barLength = barLengthOf(meter);
  const filled = divideFractions(end, barLength);
  const wholeBars = Math.floor(filled.top / filled.bottom);
  if (wholeBars === 0) return { bars: 1, place: makeFraction(0, 1) };
  const place = subtractFractions(end, multiplyFractions(barLength, makeFraction(wholeBars, 1)));
  return { bars: wholeBars, place };
}

// Where a written note sits: its bar, how far into it, and the key and meter in force.
function planNote(
  written: WrittenNote,
  where: Pick<PlannedNote, 'bar' | 'place' | 'key' | 'meter'>,
): PlannedNote {
  const at = written.source?.at ?? 0;
  const seconds = written.source?.seconds ?? 0;
  return { written, at, seconds, ...where, sounds: soundsOf(written) };
}

/** A part's written notes and rests in order, each placed in its bar, with the key and meter in force. A pickup is bar 0, so bar 1 is the first full bar. */
export function planWrittenNotes(part: ScorePart): PlannedNote[] {
  let key = part.key;
  let meter = part.meter;
  let bar = part.pickup === undefined ? 1 : 0;
  let place = firstPlace(part);
  const planned: PlannedNote[] = [];
  for (const measure of part.measures) {
    for (const written of measure.notes) {
      key = written.change?.key ?? key;
      meter = written.change?.meter ?? meter;
      planned.push(planNote(written, { bar, place, key, meter }));
      place = addFractions(place, written.length);
    }
    const next = nextMeasureStart(place, meter);
    bar += next.bars;
    place = next.place;
  }
  return planned;
}

/** Each tie as the notes it joins: from a note with a sound tied to the next, to the next note with sounds. */
export function findTies(notes: readonly PlannedNote[]): [PlannedNote, PlannedNote][] {
  const ties: [PlannedNote, PlannedNote][] = [];
  notes.forEach((note, index) => {
    if (!note.sounds.some((sound) => sound.isTiedOn)) return;
    const next = notes.slice(index + 1).find((later) => later.sounds.length > 0);
    if (next !== undefined) ties.push([note, next]);
  });
  return ties;
}

/** Each tuplet as its notes, first to last, as the score marks them. */
export function findTuplets(notes: readonly PlannedNote[]): PlannedNote[][] {
  const groups: PlannedNote[][] = [];
  for (const note of notes) {
    const place = note.written.tuplet?.place;
    if (place === 'first' || place === 'only') groups.push([]);
    if (place !== undefined) groups.at(-1)?.push(note);
  }
  return groups;
}
