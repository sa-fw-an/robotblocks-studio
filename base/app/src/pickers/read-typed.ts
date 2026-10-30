import { fractionToText, readFraction } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';

const PLAIN_NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;

/** Reads typed text like `3`, `-2.5` or `.5` as a number. */
export function readNumber(text: string): number | undefined {
  const trimmed = text.trim();
  return PLAIN_NUMBER.test(trimmed) ? Number(trimmed) : undefined;
}

// A whole fraction is kept as a number and any other as text like `1/3`, as project files save it (05 §3.1).
export function readFractionValue(text: string): PlainValue | undefined {
  const fraction = readFraction(text);
  if (fraction === undefined) return undefined;
  return fraction.bottom === 1 ? fraction.top : fractionToText(fraction);
}

/** An `anything` slot takes typed numbers as numbers and everything else as text (04 §5.2). */
export function readAnything(text: string): PlainValue {
  return readNumber(text) ?? text;
}

/** Shows a slot value as text to start a text box with. An empty slot starts with an empty box. */
export function valueToText(value: PlainValue): string {
  if (value === null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}
