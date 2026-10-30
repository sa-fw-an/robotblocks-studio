import type { ComponentType } from 'react';
import type { Fraction } from './fraction';
import type { PickerProps } from './pickers';
import type { PlainObject, PlainValue } from './plain-value';
import type { AssetRef } from './project';
import type { Value, ValueTypeName } from './values';

/** What a block's run gets for each of the base's slot types (04 §5.2). */
export type BaseSlotValues = {
  number: number;
  // A plain number when no fraction equals it, like 2 to the power 1/12, so it keeps every digit (07 §6.2).
  fraction: Fraction | number;
  text: string;
  'yes-no': boolean;
  dropdown: string;
  name: string;
  anything: Value;
  file: AssetRef;
};

/** A slot type: one of the base's, or a plugin's by full name, like `stage.color` (04 §5.2). */
export type SlotTypeName = keyof BaseSlotValues | `${string}.${string}`;

/** Limits on a slot's value (04 §5.3). */
export type SlotRules = {
  min?: number;
  max?: number;
  more?: number;
  whole?: boolean;
  allowed?: readonly PlainValue[];
  notEmpty?: boolean;
};

/** How a slot that grows with + and − is set up (04 §5.5). */
export type SlotGrowth = { min: number; max: number; count: number };

/** One slot on a block: its type, default, rules and quick picks (04 §5.1). */
export type SlotDefinition = {
  type: SlotTypeName;
  default: PlainValue;
  rules?: SlotRules;
  quickPicks?: readonly PlainValue[];
  // A dropdown's fixed list of ids, or the kind of name a name slot holds, like `logic.variable` (04 §5.4).
  options?: readonly string[] | { kind: string };
  // Settings for the slot type's picker, like `{ order: 'fifths' }`. Only that picker reads them (08 §11.1).
  pickerOptions?: PlainObject;
  // Hidden while it holds its default, like the name on a Start; the block menu adds or removes it (08 §4.2).
  optional?: true;
  lazy?: boolean;
  many?: SlotGrowth;
  whenBroken?: 'error' | 'fix';
};

/** A block's slots, by slot name, in definition order (04 §8.1). */
export type SlotDefinitions = Record<string, SlotDefinition>;

type ValueOfOneSlot<Slot extends SlotDefinition> = Slot['type'] extends keyof BaseSlotValues
  ? BaseSlotValues[Slot['type']]
  : Value;

/** What a block's run gets for one slot: one value, or a list for a slot that grows (04 §5.5). */
export type ValueOfSlot<Slot extends SlotDefinition> = Slot extends { many: SlotGrowth }
  ? ValueOfOneSlot<Slot>[]
  : ValueOfOneSlot<Slot>;

/** Slot values when the slots aren't known, as in a list of every block: any slot value fits. */
export type AnySlotValues = Record<string, Value | Value[]>;

/** The worked-out values a block's run gets. Lazy slots are left out: the block asks for them (04 §8.2). */
export type SlotValues<Slots extends SlotDefinitions> = string extends keyof Slots
  ? AnySlotValues
  : {
      [Name in keyof Slots as Slots[Name] extends { lazy: true } ? never : Name]: ValueOfSlot<
        Slots[Name]
      >;
    };

/** A slot type a plugin adds: which value type it holds, how its values turn into text and back, and its picker (04 §5.2). */
export type SlotTypeDefinition = {
  name: string;
  holds: ValueTypeName;
  toText(value: PlainValue): string;
  // Gives undefined when the typed text can't be read, so the slot keeps its last good value (04 §5.3).
  fromText(text: string): PlainValue | undefined;
  // Without one, the slot is edited as typed text (08 §11.1).
  picker?: ComponentType<PickerProps>;
};
