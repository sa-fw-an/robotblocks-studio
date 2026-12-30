import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import and from '../blocks/and';
import atLeast from '../blocks/at-least';
import atMost from '../blocks/at-most';
import equal from '../blocks/equal';
import less from '../blocks/less';
import more from '../blocks/more';
import not from '../blocks/not';
import notEqual from '../blocks/not-equal';
import or from '../blocks/or';
import xor from '../blocks/xor';
import yesNo from '../blocks/yes-no';
import { makeFakeWorld, runBlock } from './fake-ctx';

test('and is yes only when both are yes', () => {
  expect(runBlock(and, makeFakeWorld(), { left: true, right: true })).toBe(true);
  expect(runBlock(and, makeFakeWorld(), { left: true, right: false })).toBe(false);
});

test('or is yes when one or both are yes', () => {
  expect(runBlock(or, makeFakeWorld(), { left: false, right: true })).toBe(true);
  expect(runBlock(or, makeFakeWorld(), { left: false, right: false })).toBe(false);
});

test('not turns yes into no', () => {
  expect(runBlock(not, makeFakeWorld(), { value: true })).toBe(false);
});

test('xor is yes when exactly one is yes', () => {
  expect(runBlock(xor, makeFakeWorld(), { left: true, right: false })).toBe(true);
  expect(runBlock(xor, makeFakeWorld(), { left: true, right: true })).toBe(false);
});

test('equal compares numbers and exact fractions by size', () => {
  const half = makeFraction(1, 2);

  expect(runBlock(equal, makeFakeWorld(), { left: half, right: 0.5 })).toBe(true);
});

test('equal compares other values as text, so 3 equals "3"', () => {
  expect(runBlock(equal, makeFakeWorld(), { left: 3, right: '3' })).toBe(true);
  expect(runBlock(equal, makeFakeWorld(), { left: 'cat', right: 'dog' })).toBe(false);
});

test('not-equal is yes when the values are different', () => {
  expect(runBlock(notEqual, makeFakeWorld(), { left: 'cat', right: 'dog' })).toBe(true);
  expect(runBlock(notEqual, makeFakeWorld(), { left: true, right: 'yes' })).toBe(false);
});

test('less, more, at-most and at-least compare two numbers', () => {
  const world = makeFakeWorld();

  expect(runBlock(less, world, { left: 1, right: 2 })).toBe(true);
  expect(runBlock(more, world, { left: 1, right: 2 })).toBe(false);
  expect(runBlock(atMost, world, { left: 2, right: 2 })).toBe(true);
  expect(runBlock(atLeast, world, { left: 1, right: 2 })).toBe(false);
});

test('yes-no gives back its fixed value', () => {
  expect(runBlock(yesNo, makeFakeWorld(), { value: true })).toBe(true);
});

test('equal reads typed text like "1/4" as a number beside a number, and only then', () => {
  const isEqual = (left: string, right: string | number) =>
    runBlock(equal, makeFakeWorld(), { left, right });

  expect(isEqual('1/4', 0.25)).toBe(true);
  expect(runBlock(notEqual, makeFakeWorld(), { left: '1/4', right: 0.25 })).toBe(false);
  expect(isEqual('3/4', '6/8')).toBe(false);
  expect(isEqual('1/0', 0)).toBe(false);
  expect(isEqual('3/4/5', 0.75)).toBe(false);
  expect(isEqual('24/12/2026', 2)).toBe(false);
});
