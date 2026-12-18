import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';

/** The recorded notes and the keys added in the tool, as the tool window keeps them for its tool block until it opens again. */
export function workToSave(
  notes: readonly RecordedNote[],
  addedKeys: readonly ToolKey[],
): PlainValue {
  return {
    notes: notes.map((note) => ({
      keys: note.keys.map((key) => ({ ...key })),
      sixteenths: note.sixteenths,
    })),
    keys: addedKeys.map((key) => ({ ...key })),
  };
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

function readKeys(kept: PlainValue | undefined): ToolKey[] | undefined {
  if (!isList(kept)) return undefined;
  const keys = kept.map(readKey);
  return keys.every((key) => key !== undefined) ? keys : undefined;
}

function readNote(kept: PlainValue): RecordedNote | undefined {
  if (!isPlainObject(kept) || !isWholeAbove0(kept.sixteenths)) return undefined;
  const keys = readKeys(kept.keys);
  return keys === undefined ? undefined : { keys, sixteenths: kept.sixteenths };
}

/** The kept notes, when every one of them reads back; else none. Work kept before keys could be added is a plain list of notes. */
export function restoreNotes(kept: PlainValue | undefined): RecordedNote[] {
  const list = isPlainObject(kept) ? kept.notes : kept;
  if (!isList(list)) return [];
  const notes = list.map(readNote);
  return notes.every((note) => note !== undefined) ? notes : [];
}

/** The kept keys added in the tool, when every one of them reads back; else none. */
export function restoreAddedKeys(kept: PlainValue | undefined): ToolKey[] {
  if (!isPlainObject(kept)) return [];
  return readKeys(kept.keys) ?? [];
}
