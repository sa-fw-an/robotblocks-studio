import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import type { SetupNote } from './arpeggio-setup';

/** Each step's mark: how many semitones above the note it plays, or undefined for a rest. One mark a step. */
export type Marks = (number | undefined)[];

/** One sound of a play: its frequency (undefined for a rest) and how long it lasts, in whole notes. */
export type Sound = { hz: number | undefined; wholeNotes: number };

// The rows are the 12 semitones of the octave and the octave itself, in equal temperament.
export const HIGHEST_SEMITONE = 12;
const SEMITONES_PER_OCTAVE = 12;
const ROW_COUNT = HIGHEST_SEMITONE + 1;
// The rows of the key's scale are tinted; the grid can't know the key without a run, so it uses major, the default.
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
/** Marks this step at these semitones, or clears it when it is already marked there. */
export function toggleMark(marks: Marks, step: number, semitones: number): Marks {
  return marks.map((mark, place) => {
    if (place !== step) return mark;
    return mark === semitones ? undefined : semitones;
  });
}

/** Moves every mark up (1) or down (-1) a row, the top and bottom rows wrapping round. */
export function shiftMarks(marks: Marks, rows: number): Marks {
  return marks.map((mark) =>
    mark === undefined ? undefined : (mark + rows + ROW_COUNT) % ROW_COUNT,
  );
}

export function isInScale(semitones: number): boolean {
  return MAJOR_SCALE.includes(semitones);
}

/** The sound of one note at one step's mark: moved up that many semitones, or a rest of its length. */
export function soundOf(note: SetupNote, mark: number | undefined): Sound {
  const value = readFraction(String(note.value));
  return {
    hz:
      mark === undefined || note.hz === undefined
        ? undefined
        : note.hz * 2 ** (mark / SEMITONES_PER_OCTAVE),
    wholeNotes: value === undefined ? 0 : fractionToNumber(value),
  };
}

/** What Play sounds: each note in turn, once per step, at the step's mark. */
export function listSounds(notes: readonly SetupNote[], marks: Marks): Sound[] {
  return notes.flatMap((note) => marks.map((mark) => soundOf(note, mark)));
}
