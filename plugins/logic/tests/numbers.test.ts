import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import abs from '../blocks/abs';
import blend from '../blocks/blend';
import distance from '../blocks/distance';
import divide from '../blocks/divide';
import gcd from '../blocks/gcd';
import keepBetween from '../blocks/keep-between';
import lcm from '../blocks/lcm';
import minus from '../blocks/minus';
import mod from '../blocks/mod';
import negative from '../blocks/negative';
import oneOf from '../blocks/one-of';
import plus from '../blocks/plus';
import power from '../blocks/power';
import random from '../blocks/random';
import rescale from '../blocks/rescale';
import roundDown from '../blocks/round-down';
import sqrt from '../blocks/sqrt';
import times from '../blocks/times';
import { makeFakeWorld, runBlock } from './fake-ctx';

const THIRD = makeFraction(1, 3);
const HALF = makeFraction(1, 2);

test('plus adds exactly: 1/3 + 1/3 is 2/3', () => {
  expect(runBlock(plus, makeFakeWorld(), { left: THIRD, right: THIRD })).toEqual(
    makeFraction(2, 3),
  );
});

test('times keeps every digit of an irrational number: 220 × 2^(1/12)', () => {
  const ratio = 2 ** (1 / 12);
  expect(runBlock(times, makeFakeWorld(), { left: makeFraction(220, 1), right: ratio })).toBe(
    233.08188075904496,
  );
});

test('plus, minus and divide work in plain numbers when one side is irrational', () => {
  const world = makeFakeWorld();
  expect(runBlock(plus, world, { left: Math.SQRT2, right: HALF })).toBe(Math.SQRT2 + 0.5);
  expect(runBlock(minus, world, { left: Math.SQRT2, right: HALF })).toBe(Math.SQRT2 - 0.5);
  expect(runBlock(divide, world, { left: HALF, right: Math.SQRT2 })).toBe(0.5 / Math.SQRT2);
});

test('plus reads typed text like "1/3" as a number, so it still adds exactly', () => {
  expect(runBlock(plus, makeFakeWorld(), { left: '1/3', right: 1 })).toEqual(makeFraction(4, 3));
});

test('plus joins words when either side is text: "pitch " + 4 is "pitch 4"', () => {
  expect(runBlock(plus, makeFakeWorld(), { left: 'pitch ', right: 4 })).toBe('pitch 4');
});

test('plus joins text that looks like a decimal: "3.1" + 4 is "3.14"', () => {
  expect(runBlock(plus, makeFakeWorld(), { left: '3.1', right: 4 })).toBe('3.14');
});

test('plus joins a fraction to a word as its decimal', () => {
  expect(runBlock(plus, makeFakeWorld(), { left: HALF, right: ' note' })).toBe('0.5 note');
});

test('an answer with too many digits for a fraction becomes a plain number, not a rounded one', () => {
  const world = makeFakeWorld();

  expect(runBlock(times, world, { left: 0.00001, right: 0.1 })).toBeCloseTo(0.000001, 15);
  expect(runBlock(divide, world, { left: makeFraction(1, 100_000), right: 1000 })).toBe(1e-8);
  expect(
    runBlock(plus, world, { left: makeFraction(1, 99_991), right: makeFraction(1, 99_989) }),
  ).toBe((99_991 + 99_989) / (99_991 * 99_989));
});

test('minus takes away exactly: 1/2 − 1/3 is 1/6', () => {
  expect(runBlock(minus, makeFakeWorld(), { left: HALF, right: THIRD })).toEqual(
    makeFraction(1, 6),
  );
});

test('times multiplies exactly: 1/2 × 1/3 is 1/6', () => {
  expect(runBlock(times, makeFakeWorld(), { left: HALF, right: THIRD })).toEqual(
    makeFraction(1, 6),
  );
});

test('divide divides exactly: 1/2 ÷ 1/3 is 3/2', () => {
  expect(runBlock(divide, makeFakeWorld(), { left: HALF, right: THIRD })).toEqual(
    makeFraction(3, 2),
  );
});

test('divide fails kindly when dividing by zero', () => {
  const zero = makeFraction(0, 1);

  expect(() => runBlock(divide, makeFakeWorld(), { left: HALF, right: zero })).toThrow(
    new FakeFailure('divideByZero', undefined),
  );
});

test('mod gives back what is left over', () => {
  expect(runBlock(mod, makeFakeWorld(), { left: 10, right: 3 })).toBe(1);
});

test('mod counts decimals exactly: nothing is left of 1 ÷ 0.1', () => {
  expect(runBlock(mod, makeFakeWorld(), { left: 1, right: 0.1 })).toBe(0);
  expect(runBlock(mod, makeFakeWorld(), { left: -0.7, right: 0.2 })).toBe(-0.1);
});

test('mod fails kindly when dividing by zero', () => {
  expect(() => runBlock(mod, makeFakeWorld(), { left: 10, right: 0 })).toThrow(FakeFailure);
});

test('power multiplies a number by itself: 2 to the power 3 is 8', () => {
  expect(runBlock(power, makeFakeWorld(), { left: 2, right: 3 })).toBe(8);
});

test('power fails kindly when there is no answer', () => {
  expect(() => runBlock(power, makeFakeWorld(), { left: -8, right: 0.5 })).toThrow(
    new FakeFailure('noAnswer', undefined),
  );
});

test('times fails kindly when the answer is too big to hold', () => {
  expect(() => runBlock(times, makeFakeWorld(), { left: 1e200, right: 1e200 })).toThrow(
    new FakeFailure('noAnswer', undefined),
  );
});

test('plus, minus and divide fail kindly when the answer is too big to hold', () => {
  const world = makeFakeWorld();
  const fails = new FakeFailure('noAnswer', undefined);
  expect(() => runBlock(plus, world, { left: 1e308, right: 1e308 })).toThrow(fails);
  expect(() => runBlock(minus, world, { left: -1e308, right: 1e308 })).toThrow(fails);
  expect(() => runBlock(divide, world, { left: 1e308, right: 1e-10 })).toThrow(fails);
});

test('sqrt gives back the square root', () => {
  expect(runBlock(sqrt, makeFakeWorld(), { value: 64 })).toBe(8);
});

test('sqrt fails kindly for a number below zero', () => {
  expect(() => runBlock(sqrt, makeFakeWorld(), { value: -4 })).toThrow(
    new FakeFailure('negativeSquareRoot', { value: -4 }),
  );
});

test('abs drops the minus sign', () => {
  expect(runBlock(abs, makeFakeWorld(), { value: -5 })).toBe(5);
});

test('negative flips the sign', () => {
  expect(runBlock(negative, makeFakeWorld(), { value: 5 })).toBe(-5);
});

test('round-down gives back the whole number at or below', () => {
  expect(runBlock(roundDown, makeFakeWorld(), { value: -2.5 })).toBe(-3);
});

test('random uses ctx.random to pick a whole number from the first number to the second', () => {
  const world = makeFakeWorld({ randomNumbers: [0, 0.99] });

  expect(runBlock(random, world, { from: 3, to: 5 })).toBe(3);
  expect(runBlock(random, world, { from: 3, to: 5 })).toBe(5);
});

test('random works when the numbers are the other way round', () => {
  const world = makeFakeWorld({ randomNumbers: [0.99] });

  expect(runBlock(random, world, { from: 5, to: 3 })).toBe(5);
});

test('one-of uses ctx.random to pick one of its two values', () => {
  const world = makeFakeWorld({ randomNumbers: [0.2, 0.7] });

  expect(runBlock(oneOf, world, { left: 'heads', right: 'tails' })).toBe('heads');
  expect(runBlock(oneOf, world, { left: 'heads', right: 'tails' })).toBe('tails');
});

test('distance gives back how far apart two points are', () => {
  expect(runBlock(distance, makeFakeWorld(), { x1: 0, y1: 0, x2: 3, y2: 4 })).toBe(5);
});

test('keep-between leaves a number inside the range as it is', () => {
  expect(runBlock(keepBetween, makeFakeWorld(), { value: 5, low: 0, high: 10 })).toBe(5);
});

test('keep-between moves a number outside the range to the nearest end', () => {
  const world = makeFakeWorld();
  expect(runBlock(keepBetween, world, { value: 15, low: 0, high: 10 })).toBe(10);
  expect(runBlock(keepBetween, world, { value: -3, low: 0, high: 10 })).toBe(0);
});

test('keep-between works when low and high are the other way round', () => {
  expect(runBlock(keepBetween, makeFakeWorld(), { value: 15, low: 10, high: 0 })).toBe(10);
});

test('blend gives back the number part of the way from the first to the second', () => {
  const world = makeFakeWorld();
  expect(runBlock(blend, world, { from: 0, to: 100, amount: 0 })).toBe(0);
  expect(runBlock(blend, world, { from: 0, to: 100, amount: 0.25 })).toBe(25);
  expect(runBlock(blend, world, { from: 20, to: 10, amount: 1 })).toBe(10);
});

test('rescale moves 5 from the range 0 to 10 onto the range 0 to 100 as 50', () => {
  const slots = { value: 5, 'from-low': 0, 'from-high': 10, 'to-low': 0, 'to-high': 100 };
  expect(runBlock(rescale, makeFakeWorld(), slots)).toBe(50);
});

test('rescale works when the new range runs downwards', () => {
  const slots = { value: 2, 'from-low': 0, 'from-high': 10, 'to-low': 100, 'to-high': 0 };
  expect(runBlock(rescale, makeFakeWorld(), slots)).toBe(80);
});

test('rescale fails kindly when from low and from high are the same', () => {
  const slots = { value: 5, 'from-low': 3, 'from-high': 3, 'to-low': 0, 'to-high': 100 };
  expect(() => runBlock(rescale, makeFakeWorld(), slots)).toThrow(
    new FakeFailure('emptyRange', undefined),
  );
});

test('gcd gives back the biggest whole number that divides both: 12 and 18 give 6', () => {
  const world = makeFakeWorld();
  expect(runBlock(gcd, world, { left: 12, right: 18 })).toBe(6);
  expect(runBlock(gcd, world, { left: -12, right: 0 })).toBe(12);
});

test('lcm gives back the smallest whole number both divide: 4 and 6 give 12', () => {
  const world = makeFakeWorld();
  expect(runBlock(lcm, world, { left: 4, right: 6 })).toBe(12);
  expect(runBlock(lcm, world, { left: -4, right: 6 })).toBe(12);
  expect(runBlock(lcm, world, { left: 4, right: 0 })).toBe(0);
});

test('gcd and lcm fail kindly for a number that is not whole', () => {
  expect(() => runBlock(gcd, makeFakeWorld(), { left: 2.5, right: 5 })).toThrow(
    new FakeFailure('notWhole', { left: 2.5, right: 5 }),
  );
  expect(() => runBlock(lcm, makeFakeWorld(), { left: 4, right: 1.5 })).toThrow(
    new FakeFailure('notWhole', { left: 4, right: 1.5 }),
  );
});
