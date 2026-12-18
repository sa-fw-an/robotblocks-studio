// Small readers for answers from the server, which come from outside the app and are checked field by field.

type Fields = Record<string, unknown>;

/** The fields of an object in an answer, or undefined when it is not a plain object. */
export function fieldsOf(value: unknown): Fields | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  // A non-null object that is not a list: each field is read and checked on its own.
  return value as Fields;
}

/** The field's text, or `otherwise` when it is not text. */
export function textOr(value: unknown, otherwise: string): string {
  return typeof value === 'string' ? value : otherwise;
}

/** The field's number, or `otherwise` when it is not a finite number. */
export function numberOr(value: unknown, otherwise: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : otherwise;
}

/** Each item of a list, read by `read`; items it can't read are left out. Not a list reads as none. */
export function listOf<Item>(value: unknown, read: (item: unknown) => Item | undefined): Item[] {
  if (!Array.isArray(value)) return [];
  return value.map(read).filter((item) => item !== undefined);
}
