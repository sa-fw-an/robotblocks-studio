import type { ComponentType } from 'react';
import type { Fraction } from './fraction';
import type { PickerProps } from './pickers';
import type { PlainObject, PlainValue } from './plain-value';
import type { AssetRef } from './project';
import type { Value, ValueTypeName } from './values';

/** What a block's run gets for each of the base's slot types. */
export type BaseSlotValues = {
  number: number;
  // A plain number when no fraction equals it, like 2 to the power 1/12, so it keeps every digit.
  fraction: Fraction | number;
  text: string;
  'yes-no': boolean;
  dropdown: string;
  name: string;
  anything: Value;
  file: AssetRef;
};

/** A slot type: one of the base's, or a plugin's by full name, like `stage.color`. */
export type SlotTypeName = keyof BaseSlotValues | `${string}.${string}`;

/** Limits on a slot's value. */
export type SlotRules = {
  min?: number;
  max?: number;
  more?: number;
  whole?: boolean;
  allowed?: readonly PlainValue[];
  notEmpty?: boolean;
};

/** How a slot that grows with + and − is set up. */
export type SlotGrowth = { min: number; max: number; count: number };

/** One slot on a block: its type, default, rules and quick picks. */
export type SlotDefinition = {
  type: SlotTypeName;
  default: PlainValue;
  rules?: SlotRules;
  quickPicks?: readonly PlainValue[];
  // A dropdown's fixed list of ids, or the kind of name a slot holds, like `logic.variable`. For the name of a
  // start-shaped block, the kind is that block's full name.
  options?: readonly string[] | { kind: string };
  // Settings for the slot type's picker, like `{ order: 'fifths' }`. Only that picker reads them.
  pickerOptions?: PlainObject;
  // Hidden while it holds its default, like the name on a Start; the block menu adds or removes it.
  optional?: true;
  lazy?: boolean;
  many?: SlotGrowth;
  whenBroken?: 'error' | 'fix';
};

/** A block's slots, by slot name, in definition order. */
export type SlotDefinitions = Record<string, SlotDefinition>;

type ValueOfOneSlot<Slot extends SlotDefinition> = Slot['type'] extends keyof BaseSlotValues
  ? BaseSlotValues[Slot['type']]
  : Value;

/** What a block's run gets for one slot: one value, or a list for a slot that grows. */
export type ValueOfSlot<Slot extends SlotDefinition> = Slot extends { many: SlotGrowth }
  ? ValueOfOneSlot<Slot>[]
  : ValueOfOneSlot<Slot>;

/** Slot values when the slots aren't known, as in a list of every block: any slot value fits. */
export type AnySlotValues = Record<string, Value | Value[]>;

/** The worked-out values a block's run gets. Lazy slots are left out: the block asks for them. */
export type SlotValues<Slots extends SlotDefinitions> = string extends keyof Slots
  ? AnySlotValues
  : {
      [Name in keyof Slots as Slots[Name] extends { lazy: true } ? never : Name]: ValueOfSlot<
        Slots[Name]
      >;
    };

/** A slot type a plugin adds: which value type it holds, how its values turn into text and back, and its picker. */
export type SlotTypeDefinition = {
  name: string;
  holds: ValueTypeName;
  toText(value: PlainValue): string;
  // Gives undefined when the typed text can't be read, so the slot keeps its last good value.
  fromText(text: string): PlainValue | undefined;
  // Without one, the slot is edited as typed text.
  picker?: ComponentType<PickerProps>;
};

/** What a new block's slot holds: its default, or `count` of them for a slot that grows. */
export function defaultSlotValue(slot: SlotDefinition): PlainValue {
  if (slot.many === undefined) return slot.default;
  return Array.from({ length: slot.many.count }, () => slot.default);
}
