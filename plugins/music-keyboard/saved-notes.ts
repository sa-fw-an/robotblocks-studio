import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';

/** Where a kept recording belongs: a project, and the tool block in it, or '' when the window opened from Settings. */
export type NotesPlace = { project: string; from: string };

// Only the newest are kept, so the setting stays small.
const KEPT_RECORDINGS = 20;

function isAt(kept: PlainValue, place: NotesPlace): boolean {
  return isPlainObject(kept) && kept.project === place.project && kept.from === place.from;
}

/** The recorded notes the window keeps until it opens again: this place's first, in place of the ones kept before for it. */
export function notesToSave(
  saved: PlainValue | undefined,
  place: NotesPlace,
  notes: readonly RecordedNote[],
): PlainValue {
  const others = isList(saved) ? saved.filter((kept) => !isAt(kept, place)) : [];
  const kept = notes.map((note) => ({
    keys: note.keys.map((key) => ({ ...key })),
    sixteenths: note.sixteenths,
  }));
  return [{ ...place, notes: kept }, ...others].slice(0, KEPT_RECORDINGS);
}

function isWholeAbove0(value: PlainValue | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

// Kept data comes back from the user's settings, so each key is checked before it is used.
function readKey(kept: PlainValue): ToolKey | undefined {
  if (!isPlainObject(kept)) return undefined;
  const { kind, semitone, hertz, drum } = kept;
  if (kind === 'pitch' && typeof semitone === 'number' && Number.isInteger(semitone)) {
    return { kind, semitone };
  }
  if (kind === 'hertz' && typeof hertz === 'number' && hertz > 0) return { kind, hertz };
  return kind === 'drum' && typeof drum === 'string' ? { kind, drum } : undefined;
}

function readNote(kept: PlainValue): RecordedNote | undefined {
  if (!isPlainObject(kept) || !isWholeAbove0(kept.sixteenths) || !isList(kept.keys))
    return undefined;
  const keys = kept.keys.map(readKey);
  if (!keys.every((key) => key !== undefined)) return undefined;
  return { keys, sixteenths: kept.sixteenths };
}

/** The notes kept for this place, when every one of them reads back; else none. */
export function restoreNotes(saved: PlainValue | undefined, place: NotesPlace): RecordedNote[] {
  const kept = isList(saved) ? saved.find((recording) => isAt(recording, place)) : undefined;
  if (!isPlainObject(kept) || !isList(kept.notes)) return [];
  const notes = kept.notes.map(readNote);
  return notes.every((note) => note !== undefined) ? notes : [];
}
