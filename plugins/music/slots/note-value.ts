import { fractionToText } from '@rbs/plugin-api';
import type { PlainValue, SlotTypeDefinition } from '@rbs/plugin-api';
import { readNoteValue, readTypedNoteValue } from '../note-value';
import { NoteValueWheel } from './note-value-wheel';

function noteValueToText(value: PlainValue): string {
  if (typeof value === 'object') return '';
  const noteValue = readNoteValue(value);
  return noteValue === undefined ? String(value) : fractionToText(noteValue);
}

/** The `music.note-value` slot type: an exact fraction of a whole note, with the note wheel (11 §5.5). */
export const noteValueSlotType: SlotTypeDefinition = {
  name: 'note-value',
  holds: 'number',
  toText: noteValueToText,
  fromText: readTypedNoteValue,
  picker: NoteValueWheel,
};
