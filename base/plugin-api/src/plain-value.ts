import type { ProjectSlotValue } from './project';

/** Data that fits in JSON: what project files, messages and memory are made of (05 §3.1, 03 §7). */
export type PlainValue = string | number | boolean | null | readonly PlainValue[] | PlainObject;

/** An object whose fields are all plain values. */
export type PlainObject = { [field: string]: PlainValue };

/** True for a list, like the saved items of a slot that grows (04 §5.5). */
export function isList(value: ProjectSlotValue | undefined): value is readonly PlainValue[] {
  return Array.isArray(value);
}

/** True for a plain object: not a list, not null. */
export function isPlainObject(value: PlainValue | undefined): value is PlainObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
