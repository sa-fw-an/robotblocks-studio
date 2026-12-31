import {
  fractionSlotValue,
  fractionToNumber,
  isFraction,
  nearestFraction,
  readFraction,
  readFractionSlot,
} from '@rbs/plugin-api';
import type { BlockCtx, Fraction, PlainValue, Value } from '@rbs/plugin-api';

// Past this a fraction is no longer exact, and working with it soon goes past the biggest number there is.
const LARGEST_LENGTH = 1_000_000_000;

// A note value comes from a project file or another block, so it is checked here.
/** Reads a value as an exact note value, like 1/4. Undefined when it isn't a number. */
export function readNoteValue(value: Value): Fraction | undefined {
  return isFraction(value) ? value : readFractionSlot(value);
}

/** Reads typed text as a note value to save. Undefined when it isn't a number. */
export function readTypedNoteValue(text: string): PlainValue | undefined {
  const noteValue = readFraction(text);
  return noteValue === undefined ? undefined : fractionSlotValue(noteValue);
}

/** A length as an exact fraction, or stops the thread with a kind error when it is too big to work with. */
export function lengthOrFail(ctx: BlockCtx, length: Fraction | number): Fraction {
  const exact = nearestFraction(length);
  const size = fractionToNumber(exact);
  if (Math.abs(size) > LARGEST_LENGTH) return ctx.fail('tooBig', { value: size });
  return exact;
}

/** Reads a note value for a block, or stops the thread with a kind error: it must be a number more than 0. */
export function noteValueOrFail(ctx: BlockCtx, value: Value): Fraction {
  const noteValue = readNoteValue(value);
  if (noteValue === undefined) return ctx.fail('notNoteValue', { value });
  if (noteValue.top <= 0) return ctx.fail('noteValueNotPositive');
  return lengthOrFail(ctx, noteValue);
}
