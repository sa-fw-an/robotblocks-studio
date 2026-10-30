import {
  addFractions,
  divideFractions,
  fractionToNumber,
  isFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

// Maths stays exact while both sides are fractions. A plain number is an irrational answer, like 2
// to the power 1/12, so the maths is done in plain numbers and keeps every digit (07 §6.2).

export function toPlainNumber(value: Fraction | number): number {
  return typeof value === 'number' ? value : fractionToNumber(value);
}

export function addNumbers(left: Fraction | number, right: Fraction | number): Fraction | number {
  if (isFraction(left) && isFraction(right)) return addFractions(left, right);
  return toPlainNumber(left) + toPlainNumber(right);
}

export function subtractNumbers(
  left: Fraction | number,
  right: Fraction | number,
): Fraction | number {
  if (isFraction(left) && isFraction(right)) return subtractFractions(left, right);
  return toPlainNumber(left) - toPlainNumber(right);
}

export function multiplyNumbers(
  left: Fraction | number,
  right: Fraction | number,
): Fraction | number {
  if (isFraction(left) && isFraction(right)) return multiplyFractions(left, right);
  return toPlainNumber(left) * toPlainNumber(right);
}

export function divideNumbers(
  left: Fraction | number,
  right: Fraction | number,
): Fraction | number {
  if (isFraction(left) && isFraction(right)) return divideFractions(left, right);
  return toPlainNumber(left) / toPlainNumber(right);
}
