import { addFractions, makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type {
  ScoreDrum,
  ScoreKey,
  ScoreMeter,
  ScorePart,
  ScorePitch,
  WrittenNote,
} from '../score/services';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTERS_PER_OCTAVE = 7;

/** One sound of a written note on its staff: its step (C4 is 28), the block that gave it, whether it is tied to the next note,
 * its pitch or drum, and the accidental drawn before it, if any. */
export type PlannedSound = {
  step: number;
  block: string;
  isTiedOn: boolean;
  pitch?: ScorePitch;
  drum?: ScoreDrum;
  sign?: number;
};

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
  const barLength = multiplyFractions(makeFraction(meter.beatsPerBar, 1), meter.beatValue);
  return subtractFractions(barLength, pickup);
}

/** A part's written notes and rests in order, each placed in its bar, with the key and meter in force. A pickup is bar 0, so bar 1 is the first full bar. */
export function planWrittenNotes(part: ScorePart): PlannedNote[] {
  let key = part.key;
  let meter = part.meter;
  const firstBar = part.pickup === undefined ? 1 : 0;
  return part.measures.flatMap((measure, index) => {
    let place = index === 0 ? firstPlace(part) : makeFraction(0, 1);
    return measure.notes.map((written) => {
      key = written.change?.key ?? key;
      meter = written.change?.meter ?? meter;
      const at = written.source?.at ?? 0;
      const seconds = written.source?.seconds ?? 0;
      const note = { written, at, seconds, bar: firstBar + index, place, key, meter };
      place = addFractions(place, written.length);
      return { ...note, sounds: soundsOf(written) };
    });
  });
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
