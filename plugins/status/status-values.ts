import { isList } from '@rbs/plugin-api';
import type { PlainValue, ThreadStatus } from '@rbs/plugin-api';

// Shown for a field with no value yet, like a tempo that follows the master tempo.
const NO_VALUE = '–';
const MOST_DECIMALS = 2;

function numberText(number: number): string {
  return String(Math.round(number * 10 ** MOST_DECIMALS) / 10 ** MOST_DECIMALS);
}

function fractionText(top: number, bottom: number): string {
  return bottom === 1 ? numberText(top) : `${numberText(top)}/${numberText(bottom)}`;
}

// The Status tool knows no plugin's types, so it reads plain shapes: a fraction, a pitch, or any list of values.
/** A field's value as short text: `1/4` for a fraction (`4` for 4/1), `sol 4` for a pitch, the parts joined for anything else. */
export function valueText(value: PlainValue, yesNo: { yes: string; no: string }): string {
  if (value === null) return NO_VALUE;
  if (typeof value === 'number') return numberText(value);
  if (typeof value === 'boolean') return value ? yesNo.yes : yesNo.no;
  if (typeof value === 'string') return value;
  if (isList(value)) return value.map((item) => valueText(item, yesNo)).join(', ');
  const { top, bottom } = value;
  if (typeof top === 'number' && typeof bottom === 'number') {
    return fractionText(top, bottom);
  }
  const parts = Object.values(value).map((part) => valueText(part, yesNo));
  return parts.length === 0 ? NO_VALUE : parts.join(' ');
}

// Only the Harmony row and the Oscilloscope read these, so the table leaves them out of its columns.
const HIDDEN_FIELDS = ['music.sounding', 'turtle.penColor'];

/** Every field any running thread shows, by full name like `music.tempo`, in the order they first appear, but those not made for the table. */
export function listFields(threads: readonly ThreadStatus[]): string[] {
  const fields = new Set<string>();
  for (const thread of threads) for (const field of Object.keys(thread.fields)) fields.add(field);
  return [...fields].filter((field) => !HIDDEN_FIELDS.includes(field));
}
