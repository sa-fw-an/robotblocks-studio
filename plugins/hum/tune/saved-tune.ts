import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { TuneNote } from './snap-lengths';
import { HIGHEST_KEY } from './tune-edits';

// The same limits as music's tempo blocks.
export const LOWEST_TEMPO = 30;
export const HIGHEST_TEMPO = 1000;

/** A tune and its tempo, in quarter notes a minute. */
export type Tune = { notes: readonly TuneNote[]; bpm: number };

/** Whether the tempo box and the blocks take this tempo. */
export function isTempo(bpm: number): boolean {
  return bpm >= LOWEST_TEMPO && bpm <= HIGHEST_TEMPO;
}

/** The tune as the project keeps it, with the ids of the blocks the tool made from it. */
export function tuneToSave({ notes, bpm }: Tune, made: PlainValue): PlainValue {
  // A rest has no key, and a project keeps no undefined.
  const kept = notes.map(({ semitone, sixteenths }): PlainValue =>
    semitone === undefined ? { sixteenths } : { semitone, sixteenths },
  );
  return { notes: kept, bpm, made };
}

function isWholeFrom(value: PlainValue | undefined, least: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= least;
}

// Kept work comes from a project file, so each note is checked before it is used.
function readNote(kept: PlainValue): TuneNote | undefined {
  if (!isPlainObject(kept)) return undefined;
  const { semitone, sixteenths } = kept;
  if (!isWholeFrom(sixteenths, 1)) return undefined;
  if (semitone === undefined) return { semitone, sixteenths };
  return isWholeFrom(semitone, 0) && semitone <= HIGHEST_KEY ? { semitone, sixteenths } : undefined;
}

/** The kept tune, or undefined when there is none or a part of it can't be read. */
export function restoreTune(kept: PlainValue | undefined): Tune | undefined {
  if (!isPlainObject(kept) || !isList(kept.notes)) return undefined;
  const { bpm } = kept;
  if (typeof bpm !== 'number' || !isTempo(bpm)) return undefined;
  const notes = kept.notes.map(readNote).filter((note) => note !== undefined);
  return notes.length === kept.notes.length ? { notes, bpm } : undefined;
}

/** The ids of the blocks the tool made, as kept: the `tools` service checks them. */
export function restoreMade(kept: PlainValue | undefined): PlainValue {
  return isPlainObject(kept) ? (kept.made ?? []) : [];
}
