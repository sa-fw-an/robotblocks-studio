import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { RecordedNote } from './recording';
import { isTempo } from './tempo-limits';
import type { ToolKey } from './tool-keys';

/** What the project keeps of the tool for its tool block. */
export type KeyboardWork = {
  notes: readonly RecordedNote[];
  addedKeys: readonly ToolKey[];
  bpm: number;
  // The instrument picked in the tool; undefined follows the tool block's own.
  instrument: string | undefined;
  // The ids of the blocks the tool made.
  made: PlainValue | undefined;
};

/** The tool's work as the project keeps it. */
export function workToSave(work: KeyboardWork): PlainValue {
  const { bpm, instrument, made } = work;
  return {
    notes: work.notes.map((note) => ({
      keys: note.keys.map((key) => ({ ...key })),
      sixteenths: note.sixteenths,
    })),
    keys: work.addedKeys.map((key) => ({ ...key })),
    bpm,
    ...(instrument === undefined ? {} : { instrument }),
    made: made ?? [],
  };
}

function isWholeAbove0(value: PlainValue | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

// Kept data comes from a project file, so each key is checked before it is used.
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

/** The kept tempo, when it is one the tempo box takes. Work from before it was kept has none. */
export function restoreTempo(kept: PlainValue | undefined): number | undefined {
  if (!isPlainObject(kept) || typeof kept.bpm !== 'number') return undefined;
  return isTempo(kept.bpm) ? kept.bpm : undefined;
}

/** The instrument picked in the tool, while a plugin still has it. */
export function restoreInstrument(
  kept: PlainValue | undefined,
  instruments: readonly string[],
): string | undefined {
  const instrument = isPlainObject(kept) ? kept.instrument : undefined;
  return instruments.find((known) => known === instrument);
}

/** The ids of the blocks the tool made, as kept: the `tools` service checks them. */
export function madeBlocksOf(kept: PlainValue | undefined): PlainValue | undefined {
  return isPlainObject(kept) ? kept.made : undefined;
}
