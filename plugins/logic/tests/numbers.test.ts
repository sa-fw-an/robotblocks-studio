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

test('plus, minus, times and divide are exact with fractions', () => {
  const world = makeFakeWorld();
  expect(runBlock(plus, world, { left: THIRD, right: THIRD })).toEqual(makeFraction(2, 3));
  expect(runBlock(minus, world, { left: HALF, right: THIRD })).toEqual(makeFraction(1, 6));
  expect(runBlock(times, world, { left: HALF, right: THIRD })).toEqual(makeFraction(1, 6));
  expect(runBlock(divide, world, { left: HALF, right: THIRD })).toEqual(makeFraction(3, 2));
});

test('power, sqrt, abs, negative, round-down and distance give their answer', () => {
  const world = makeFakeWorld();
  expect(runBlock(power, world, { left: 2, right: 3 })).toBe(8);
  expect(runBlock(sqrt, world, { value: 64 })).toBe(8);
  expect(runBlock(abs, world, { value: -5 })).toBe(5);
  expect(runBlock(negative, world, { value: 5 })).toBe(-5);
  expect(runBlock(roundDown, world, { value: -2.5 })).toBe(-3);
  expect(runBlock(distance, world, { x1: 1, y1: 1, x2: 4, y2: 5 })).toBe(5);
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

test('plus joins words when either side is text, even text that looks like a decimal', () => {
  const world = makeFakeWorld();
  expect(runBlock(plus, world, { left: 'pitch ', right: 4 })).toBe('pitch 4');
  expect(runBlock(plus, world, { left: '3.1', right: 4 })).toBe('3.14');
  expect(runBlock(plus, world, { left: HALF, right: ' note' })).toBe('0.5 note');
});

test('an answer with too many digits for a fraction becomes a plain number, not a rounded one', () => {
  const world = makeFakeWorld();

  expect(runBlock(times, world, { left: 0.00001, right: 0.1 })).toBeCloseTo(0.000001, 15);
  expect(runBlock(divide, world, { left: makeFraction(1, 100_000), right: 1000 })).toBe(1e-8);
  expect(
    runBlock(plus, world, { left: makeFraction(1, 99_991), right: makeFraction(1, 99_989) }),
  ).toBe((99_991 + 99_989) / (99_991 * 99_989));
});

test('divide and mod fail kindly when dividing by zero', () => {
  const slots = { left: HALF, right: makeFraction(0, 1) };
  const fails = new FakeFailure('divideByZero');
  expect(() => runBlock(divide, makeFakeWorld(), slots)).toThrow(fails);
  expect(() => runBlock(mod, makeFakeWorld(), { left: 10, right: 0 })).toThrow(fails);
});

test('mod gives what is left over, and counts decimals exactly: nothing is left of 1 ÷ 0.1', () => {
  expect(runBlock(mod, makeFakeWorld(), { left: 10, right: 3 })).toBe(1);
  expect(runBlock(mod, makeFakeWorld(), { left: 1, right: 0.1 })).toBe(0);
  expect(runBlock(mod, makeFakeWorld(), { left: -0.7, right: 0.2 })).toBe(-0.1);
});

test('power fails kindly when there is no answer', () => {
  expect(() => runBlock(power, makeFakeWorld(), { left: -8, right: 0.5 })).toThrow(
    new FakeFailure('noAnswer', undefined),
  );
});

test('plus, minus, times and divide fail kindly when the answer is too big to hold', () => {
  const world = makeFakeWorld();
  const fails = new FakeFailure('noAnswer', undefined);
  expect(() => runBlock(plus, world, { left: 1e308, right: 1e308 })).toThrow(fails);
  expect(() => runBlock(minus, world, { left: -1e308, right: 1e308 })).toThrow(fails);
  expect(() => runBlock(times, world, { left: 1e200, right: 1e200 })).toThrow(fails);
  expect(() => runBlock(divide, world, { left: 1e308, right: 1e-10 })).toThrow(fails);
});

test('sqrt fails kindly for a number below zero', () => {
  expect(() => runBlock(sqrt, makeFakeWorld(), { value: -4 })).toThrow(
    new FakeFailure('negativeSquareRoot', { value: -4 }),
  );
});

test('random uses ctx.random to pick a whole number from the first number to the second, in either order', () => {
  const world = makeFakeWorld({ randomNumbers: [0, 0.99, 0.99] });

  expect(runBlock(random, world, { from: 3, to: 5 })).toBe(3);
  expect(runBlock(random, world, { from: 3, to: 5 })).toBe(5);
  expect(runBlock(random, world, { from: 5, to: 3 })).toBe(5);
});

test('one-of uses ctx.random to pick one of its two values', () => {
  const world = makeFakeWorld({ randomNumbers: [0.2, 0.7] });

  expect(runBlock(oneOf, world, { left: 'heads', right: 'tails' })).toBe('heads');
  expect(runBlock(oneOf, world, { left: 'heads', right: 'tails' })).toBe('tails');
});

test('keep-between moves a number outside the range to the nearest end, whichever end comes first', () => {
  const world = makeFakeWorld();
  expect(runBlock(keepBetween, world, { value: 5, low: 0, high: 10 })).toBe(5);
  expect(runBlock(keepBetween, world, { value: 15, low: 0, high: 10 })).toBe(10);
  expect(runBlock(keepBetween, world, { value: -3, low: 0, high: 10 })).toBe(0);
  expect(runBlock(keepBetween, world, { value: 15, low: 10, high: 0 })).toBe(10);
});

test('blend gives back the number part of the way from the first to the second', () => {
  const world = makeFakeWorld();
  expect(runBlock(blend, world, { from: 0, to: 100, amount: 0 })).toBe(0);
  expect(runBlock(blend, world, { from: 0, to: 100, amount: 0.25 })).toBe(25);
  expect(runBlock(blend, world, { from: 20, to: 10, amount: 1 })).toBe(10);
});

test('rescale moves a number from one range onto another, which may run downwards', () => {
  const from = { 'from-low': 0, 'from-high': 10 };
  const world = makeFakeWorld();
  expect(runBlock(rescale, world, { value: 5, ...from, 'to-low': 0, 'to-high': 100 })).toBe(50);
  expect(runBlock(rescale, world, { value: 2, ...from, 'to-low': 100, 'to-high': 0 })).toBe(80);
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
