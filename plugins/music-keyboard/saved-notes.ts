import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';

/** The recorded notes as the tool window keeps them for its tool block until it opens again. */
export function notesToSave(notes: readonly RecordedNote[]): PlainValue {
  return notes.map((note) => ({
    keys: note.keys.map((key) => ({ ...key })),
    sixteenths: note.sixteenths,
  }));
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

/** The kept notes, when every one of them reads back; else none. */
export function restoreNotes(kept: PlainValue | undefined): RecordedNote[] {
  if (!isList(kept)) return [];
  const notes = kept.map(readNote);
  return notes.every((note) => note !== undefined) ? notes : [];
}
