import { expect, test } from 'vitest';
import {
  addFractions,
  compareFractions,
  divideFractions,
  exactFraction,
  fractionFromNumber,
  fractionSlotValue,
  fractionToNumber,
  fractionToText,
  greatestCommonDivisor,
  isFraction,
  makeFraction,
  multiplyFractions,
  nearestFraction,
  readFraction,
  readFractionSlot,
  subtractFractions,
} from '../src/index';

test('a fraction is kept reduced, so 2/8 becomes 1/4', () => {
  expect(makeFraction(2, 8)).toEqual({ top: 1, bottom: 4 });
});

test('a negative bottom moves the minus sign to the top', () => {
  expect(makeFraction(1, -3)).toEqual({ top: -1, bottom: 3 });
});

test('zero is always 0/1', () => {
  expect(makeFraction(0, -7)).toEqual({ top: 0, bottom: 1 });
});

test('a bottom of 0 is a bug and throws', () => {
  expect(() => makeFraction(1, 0)).toThrow('0 as its bottom');
});

test('a fraction with a huge top and bottom is rounded to the nearest 1/100,000', () => {
  expect(makeFraction(3_000_000_001, 2_000_000_000)).toEqual({ top: 3, bottom: 2 });
});

test('1/3 plus 1/3 is exactly 2/3', () => {
  const third = makeFraction(1, 3);
  expect(addFractions(third, third)).toEqual({ top: 2, bottom: 3 });
});

test('1/2 minus 3/4 is exactly -1/4', () => {
  expect(subtractFractions(makeFraction(1, 2), makeFraction(3, 4))).toEqual({ top: -1, bottom: 4 });
});

test('1/4 times 3/2 is exactly 3/8', () => {
  expect(multiplyFractions(makeFraction(1, 4), makeFraction(3, 2))).toEqual({ top: 3, bottom: 8 });
});

test('1/12 divided by 1/3 is exactly 1/4', () => {
  expect(divideFractions(makeFraction(1, 12), makeFraction(1, 3))).toEqual({ top: 1, bottom: 4 });
});

test('dividing by 0 is a bug and throws', () => {
  expect(() => divideFractions(makeFraction(1, 2), makeFraction(0, 1))).toThrow(
    "A fraction can't have 0 as its bottom",
  );
});

test.each([
  ['0.3', { top: 3, bottom: 10 }],
  ['-2.5', { top: -5, bottom: 2 }],
  [' 1/4 ', { top: 1, bottom: 4 }],
  ['1 1/2', { top: 3, bottom: 2 }],
  ['3 apples', undefined],
  ['1/0', undefined],
])('typed text "%s" reads as %j', (text, fraction) => {
  expect(readFraction(text)).toEqual(fraction);
});

test('a number too long to hold does not read as a number', () => {
  const tooLong = '9'.repeat(400);
  expect(readFraction(tooLong)).toBeUndefined();
  expect(readFraction('9'.repeat(307))).toBeUndefined();
  expect(readFraction(`0.${tooLong}`)).toBeUndefined();
  expect(readFraction(`1/${tooLong}`)).toBeUndefined();
});

test('a very long number reads back from the text it is written as', () => {
  const long = { top: 1e25, bottom: 1 };
  expect(readFraction('1'.padEnd(26, '0'))).toEqual(long);
  expect(readFraction(fractionToText(long))).toEqual(long);
});

test('empty text does not read as a number', () => {
  expect(readFraction('')).toBeUndefined();
});

test('a neat number like 0.75 becomes exactly 3/4', () => {
  expect(fractionFromNumber(0.75)).toEqual({ top: 3, bottom: 4 });
});

test('pi becomes 355/113, the nearest fraction with a bottom of at most 10,000', () => {
  expect(fractionFromNumber(Math.PI)).toEqual({ top: 355, bottom: 113 });
});

test('exactFraction finds 1/3 for the number nearest a third', () => {
  expect(exactFraction(1 / 3)).toEqual({ top: 1, bottom: 3 });
});

test('exactFraction finds no fraction for an irrational number like 2 to the power 1/12', () => {
  expect(exactFraction(2 ** (1 / 12))).toBeUndefined();
});

test('nearestFraction turns a plain number into its nearest fraction, for timing', () => {
  expect(nearestFraction(Math.PI)).toEqual({ top: 355, bottom: 113 });
});

test('a fraction turns into a normal number', () => {
  expect(fractionToNumber(makeFraction(1, 8))).toBe(0.125);
});

test('a fraction is written as text like 1/3, and a whole one as 3', () => {
  expect(fractionToText(makeFraction(1, 3))).toBe('1/3');
  expect(fractionToText(makeFraction(6, 2))).toBe('3');
});

test('isFraction tells a fraction from a number, text or another object', () => {
  expect(isFraction(makeFraction(1, 3))).toBe(true);
  expect(isFraction(0.5)).toBe(false);
  expect(isFraction('1/3')).toBe(false);
  expect(isFraction({ hue: 50 })).toBe(false);
});

test('compareFractions says which fraction is smaller, so 1/3 comes before 1/2', () => {
  expect(compareFractions(makeFraction(1, 3), makeFraction(1, 2))).toBeLessThan(0);
  expect(compareFractions(makeFraction(1, 2), makeFraction(1, 3))).toBeGreaterThan(0);
  expect(compareFractions(makeFraction(2, 4), makeFraction(1, 2))).toBe(0);
});

test('compareFractions sorts fractions from smallest to largest', () => {
  const fractions = [makeFraction(3, 4), makeFraction(-1, 2), makeFraction(1, 8)];

  const sorted = fractions.toSorted(compareFractions);

  expect(sorted.map(fractionToText)).toEqual(['-1/2', '1/8', '3/4']);
});

test('the greatest common divisor of 8 and 12 is 4, and of a number and 0 is the number', () => {
  expect(greatestCommonDivisor(8, 12)).toBe(4);
  expect(greatestCommonDivisor(-8, 12)).toBe(4);
  expect(greatestCommonDivisor(7, 0)).toBe(7);
});

test('the biggest numbers there are still make a fraction', () => {
  expect(makeFraction(1e308, 1)).toEqual({ top: 1e308, bottom: 1 });
  expect(multiplyFractions(makeFraction(1e200, 1), makeFraction(1e105, 1)).bottom).toBe(1);
});

test('a fraction slot reads from a number or text, and nothing else reads as one', () => {
  expect(readFractionSlot(0.5)).toEqual({ top: 1, bottom: 2 });
  expect(readFractionSlot('3/8')).toEqual({ top: 3, bottom: 8 });
  expect(readFractionSlot('fast')).toBeUndefined();
  expect(readFractionSlot(Infinity)).toBeUndefined();
  expect(readFractionSlot({ block: 'b1' })).toBeUndefined();
});

test('a fraction slot saves a whole fraction as a number and any other as text', () => {
  expect(fractionSlotValue(makeFraction(4, 2))).toBe(2);
  expect(fractionSlotValue(makeFraction(3, 8))).toBe('3/8');
});
