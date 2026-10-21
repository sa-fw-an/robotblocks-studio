/** Data that fits in JSON: what project files, messages and memory are made of (05 §3.1, 03 §7). */
export type PlainValue = string | number | boolean | null | readonly PlainValue[] | PlainObject;

/** An object whose fields are all plain values. */
export type PlainObject = { [field: string]: PlainValue };
