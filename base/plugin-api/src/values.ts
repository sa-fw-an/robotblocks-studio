import type { PlainObject } from './plain-value';

/** A value a block works with while running: a number, an exact fraction, text, yes/no or a plugin's value (04 §6). */
export type Value = number | string | boolean | PlainObject;

/** The base's own value types (04 §6). */
export type BaseValueTypeName = 'number' | 'text' | 'yes-no' | 'anything';

/** A value type: one of the base's, or a plugin's by full name, like `stage.color`. */
export type ValueTypeName = BaseValueTypeName | `${string}.${string}`;

/** A value type a plugin adds. It must say how its values turn into text (04 §6). */
export type ValueTypeDefinition = {
  name: string;
  toText(value: Value): string;
};
