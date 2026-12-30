import { exactFraction, fractionToNumber, isFraction, readFraction } from '@rbs/plugin-api';
import type { BlockCtx, Fraction, PlainValue, Value } from '@rbs/plugin-api';
import type { LogicService } from './services';

export function isValue(plain: PlainValue): plain is Value {
  return plain !== null && !Array.isArray(plain);
}

export function valueToText(value: Value): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  // Fixed words, not translated, so a program acts the same in every language.
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  // Shown as a decimal, as every printed number is, though the maths inside stays exact.
  if (isFraction(value)) return String(fractionToNumber(value));
  return JSON.stringify(value);
}

// Plain numbers pick up tiny errors far after the point, like 0.30000000000000004.
const PRINTED_DECIMALS = 12;

/** A value as print and plus show it: another plugin's value as that plugin writes it, like a pitch as C4. */
export function valueToPrintedText(ctx: BlockCtx, value: Value): string {
  if (typeof value === 'number') return String(Number(value.toFixed(PRINTED_DECIMALS)));
  if (typeof value !== 'object' || isFraction(value)) return valueToText(value);
  return ctx.service<LogicService>('logic').printedText(ctx, value);
}

function valueToNumber(value: Value): number | undefined {
  if (typeof value === 'number') return value;
  if (isFraction(value)) return fractionToNumber(value);
  return undefined;
}

// Text like "3" or "1/3" counts as a number too, so a typed fraction stays exact. A number no
// fraction equals stays a plain number.
export function readNumberValue(value: Value): Fraction | number | undefined {
  if (typeof value === 'number') return exactFraction(value) ?? value;
  if (typeof value === 'string') return readFraction(value);
  if (isFraction(value)) return value;
  return undefined;
}

// A project saves a typed fraction as text, so beside a number "1/4" is 0.25.
function sizeBeside(value: Value, other: Value): number | undefined {
  if (typeof value !== 'string') return valueToNumber(value);
  if (!value.includes('/') || valueToNumber(other) === undefined) return undefined;
  const fraction = readFraction(value);
  return fraction && fractionToNumber(fraction);
}

// Numbers and fractions compare by size; anything else compares as text, so 3 equals "3".
export function isSameValue(left: Value, right: Value): boolean {
  const leftNumber = sizeBeside(left, right);
  const rightNumber = sizeBeside(right, left);
  if (leftNumber !== undefined && rightNumber !== undefined) return leftNumber === rightNumber;
  return valueToText(left) === valueToText(right);
}
