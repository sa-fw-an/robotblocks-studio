import type { JsonValue } from '../json.ts';
import { fieldOf } from './json-fields.ts';

/** A text field of the app's body, trimmed, or undefined when it is missing, not text, or longer than `most` characters. */
export function readText(
  body: JsonValue | undefined,
  name: string,
  most: number,
): string | undefined {
  const value = fieldOf(body, name);
  if (typeof value !== 'string' || value.length > most) return undefined;
  return value.trim();
}
