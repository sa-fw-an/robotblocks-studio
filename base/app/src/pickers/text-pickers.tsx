import type { ComponentType } from 'react';
import type { PickerProps, PlainValue, SlotTypeDefinition } from '@rbs/plugin-api';
import { readAnything, valueToText } from './read-typed';
import { useTypedValue } from './typed-value';
import type { ReadText } from './typed-value';
import { TypedValueBox } from './typed-value-box';

function keepText(text: string): PlainValue {
  return text;
}

function TypedText({ picker, read }: { picker: PickerProps; read: ReadText }) {
  const typed = useTypedValue(picker, valueToText(picker.value), read);
  return <TypedValueBox typed={typed} />;
}

/** The picker for a `text` slot: a text box. */
export function TextBox(props: PickerProps) {
  return <TypedText picker={props} read={keepText} />;
}

/** The picker for an `anything` slot: a text box that also takes numbers. */
export function AnythingBox(props: PickerProps) {
  return <TypedText picker={props} read={readAnything} />;
}

// A plugin's slot type without a picker is edited as typed text, read its own way.
export function makeTypedTextPicker(slotType: SlotTypeDefinition): ComponentType<PickerProps> {
  return function SlotTypeText(props: PickerProps) {
    // An empty slot starts with an empty box, so the slot type never sees null.
    const startText = props.value === null ? '' : slotType.toText(props.value);
    const typed = useTypedValue(props, startText, (text) => slotType.fromText(text));
    return <TypedValueBox typed={typed} />;
  };
}
