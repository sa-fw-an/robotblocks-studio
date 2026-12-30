import { fractionToText, readFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

// The end, like `e+25`, is how a very long number is shown again.
const PLAIN_NUMBER = /^-?(\d+(\.\d*)?|\.\d+)(e[+-]\d+)?$/;

/** Reads typed text like `3`, `-2.5` or `.5` as a number. One too long to hold can't be read. */
export function readNumber(text: string): number | undefined {
  const trimmed = text.trim();
  if (!PLAIN_NUMBER.test(trimmed)) return undefined;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : undefined;
}

// A whole fraction is kept as a number and any other as text like `1/3`, as project files save it.
export function readFractionValue(text: string): PlainValue | undefined {
  const fraction = readFraction(text);
  if (fraction === undefined) return undefined;
  return fraction.bottom === 1 ? fraction.top : fractionToText(fraction);
}

/** An `anything` slot takes typed numbers as numbers and everything else as text. */
export function readAnything(text: string): PlainValue {
  return readNumber(text) ?? text;
}

/** Shows a slot value as text to start a text box with. An empty slot starts with an empty box. */
export function valueToText(value: PlainValue): string {
  if (value === null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}
