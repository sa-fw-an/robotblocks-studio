import { useState } from 'react';
import type { PickerProps } from '@rbs/plugin-api';
import { readNoteValue, readTypedNoteValue } from '../note-value';
import { findNoteChoice, NOTE_KINDS, noteRings, pickNotePart } from './note-value-rings';

function startText(props: PickerProps): string {
  return typeof props.value === 'string' || typeof props.value === 'number'
    ? String(props.value)
    : '';
}

/** The picker for a `music.note-value` slot: a note wheel from 1/1 to 1/64, dotted or triplet, and a box for any fraction (11 §5.5). */
export function NoteValueWheel(props: PickerProps) {
  const { api } = props;
  const [choice, setChoice] = useState(() => {
    return typeof props.value === 'object' ? undefined : findNoteChoice(readNoteValue(props.value));
  });
  const kinds = Object.fromEntries(
    NOTE_KINDS.map((kind) => [kind, api.text.find(`note-value-wheel.${kind}`)]),
  );
  const words = {
    note: api.text.find('note-value-wheel.note'),
    kind: api.text.find('note-value-wheel.kind'),
    kinds,
  };
  return (
    <props.parts.Wheel
      picker={props}
      label={api.text.find('note-value-wheel.label')}
      rings={noteRings(choice, words)}
      startText={startText(props)}
      onPick={(ring, key) => {
        const picked = pickNotePart(choice, ring, key);
        setChoice(picked.choice);
        return picked.text;
      }}
      read={readTypedNoteValue}
    />
  );
}
