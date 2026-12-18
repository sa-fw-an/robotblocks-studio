import { fieldOf } from '../../json.ts';

/** A text field of a request's body or query, or undefined when it is missing or not text. */
export function textField(source: unknown, name: string): string | undefined {
  const value = fieldOf(source, name);
  return typeof value === 'string' ? value : undefined;
}

/** A text field that must have something in it, or the default when it is missing, not text or blank. */
export function textOrDefault(source: unknown, name: string, fallback: string): string {
  const value = textField(source, name);
  return value === undefined || value.trim() === '' ? fallback : value;
}
