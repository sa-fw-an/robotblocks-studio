import { exactFraction, fractionToNumber, isFraction, makeFraction } from '@rbs/plugin-api';
import type { BlockCtx, Fraction } from '@rbs/plugin-api';

// Maths stays exact while both sides are fractions. A plain number is an irrational answer, like 2
// to the power 1/12, or one with too many digits for a fraction, so the maths is done in plain numbers.

export function toPlainNumber(value: Fraction | number): number {
  return typeof value === 'number' ? value : fractionToNumber(value);
}

// An answer too big to hold comes out as Infinity, which no other block can use.
export function checkAnswer(ctx: BlockCtx, answer: Fraction | number): Fraction | number {
  if (typeof answer === 'number' && !Number.isFinite(answer)) return ctx.fail('noAnswer');
  return answer;
}

type WholeParts = { top: bigint; bottom: bigint };

// Bigints, as two parts of a fraction multiplied can have more digits than a number holds.
function wholePartsOf({ top, bottom }: Fraction): WholeParts {
  return { top: BigInt(top), bottom: BigInt(bottom) };
}

// `makeFraction` rounds an answer whose top or bottom is too big, so that one is given as a plain number.
function answerOf(top: bigint, bottom: bigint): Fraction | number {
  const plain = Number(top) / Number(bottom);
  if (!Number.isFinite(plain)) return plain;
  const fraction = makeFraction(Number(top), Number(bottom));
  const parts = wholePartsOf(fraction);
  return parts.top * bottom === top * parts.bottom ? fraction : plain;
}

export function addNumbers(left: Fraction | number, right: Fraction | number): Fraction | number {
  if (!isFraction(left) || !isFraction(right)) return toPlainNumber(left) + toPlainNumber(right);
  const [first, second] = [wholePartsOf(left), wholePartsOf(right)];
  return answerOf(
    first.top * second.bottom + second.top * first.bottom,
    first.bottom * second.bottom,
  );
}

export function subtractNumbers(
  left: Fraction | number,
  right: Fraction | number,
): Fraction | number {
  if (!isFraction(left) || !isFraction(right)) return toPlainNumber(left) - toPlainNumber(right);
  const [first, second] = [wholePartsOf(left), wholePartsOf(right)];
  return answerOf(
    first.top * second.bottom - second.top * first.bottom,
    first.bottom * second.bottom,
  );
}

export function multiplyNumbers(
  left: Fraction | number,
  right: Fraction | number,
): Fraction | number {
  if (!isFraction(left) || !isFraction(right)) return toPlainNumber(left) * toPlainNumber(right);
  const [first, second] = [wholePartsOf(left), wholePartsOf(right)];
  return answerOf(first.top * second.top, first.bottom * second.bottom);
}

export function divideNumbers(
  left: Fraction | number,
  right: Fraction | number,
): Fraction | number {
  if (!isFraction(left) || !isFraction(right)) return toPlainNumber(left) / toPlainNumber(right);
  const [first, second] = [wholePartsOf(left), wholePartsOf(right)];
  return answerOf(first.top * second.bottom, first.bottom * second.top);
}

/** What is left over after dividing, exact for decimals too: 0.7 holds 0.1 seven times, with 0 left. */
export function remainderOf(left: number, right: number): number {
  const [leftFraction, rightFraction] = [exactFraction(left), exactFraction(right)];
  if (leftFraction === undefined || rightFraction === undefined) return left % right;
  const [first, second] = [wholePartsOf(leftFraction), wholePartsOf(rightFraction)];
  return toPlainNumber(
    answerOf(
      (first.top * second.bottom) % (second.top * first.bottom),
      first.bottom * second.bottom,
    ),
  );
}
