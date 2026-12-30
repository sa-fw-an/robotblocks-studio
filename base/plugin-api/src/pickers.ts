import type { ComponentType } from 'react';
import type { PluginApi } from './api';
import type { PlainObject, PlainValue } from './plain-value';
import type { SlotDefinition, SlotRules } from './slots';

/** One wedge on the Wheel: the key its picker knows it by, and the word it shows and is read out as. */
export type WheelWedge = { key: string; word: string };

/** One ring of wedges, from the inside out, like hour, then minute, then second. */
export type WheelRing = {
  // Read out for the ring as a whole, like "minute".
  label: string;
  wedges: readonly WheelWedge[];
  picked: string | undefined;
};

/** What a picker hands the Wheel: its rings, and how the typed-value box in the middle works. */
export type WheelProps = {
  // The picker the Wheel belongs to: the Wheel checks its rules, previews good values and commits on OK.
  picker: PickerProps;
  label: string;
  rings: readonly WheelRing[];
  // The text the typed-value box starts with.
  startText: string;
  // Gives back the box's new text once a wedge is picked. The Wheel previews it if it reads well.
  onPick: (ring: number, key: string) => string;
  // Reads the box's text as a slot value, or gives undefined when it can't.
  read: (text: string) => PlainValue | undefined;
};

/** Parts of the base that a plugin's picker may use. A plugin imports only the Plugin API, so the App hands them over. */
export type PickerParts = { Wheel: ComponentType<WheelProps> };

/** What the editor hands a slot type's picker. Preview makes no edit step; commit makes one. */
export type PickerProps = {
  value: PlainValue;
  rules: SlotRules;
  quickPicks: readonly PlainValue[];
  options: SlotDefinition['options'];
  // The slot's own settings for its picker, like `{ order: 'fifths' }`. Empty when the slot gives none.
  pickerOptions: PlainObject;
  // The api of the plugin that owns the slot type, so a preview can use a service, like showing a color.
  // A base slot type has no plugin, so its picker gets the api of the block's plugin.
  api: PluginApi;
  parts: PickerParts;
  preview(value: PlainValue): void;
  // Takes the preview back, like when typed text can't be read: a tap away then keeps the slot's value.
  clearPreview(): void;
  commit(value: PlainValue): void;
  cancel(): void;
};
