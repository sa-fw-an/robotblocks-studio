import { makeFraction } from '@rbs/plugin-api';
import type { BlockDefinition } from '@rbs/plugin-api';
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
import { makeFakeWorld, runBlock } from './fake-ctx';

test('and, or, xor and not give yes and no as their names say', () => {
  const pairs = [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ];
  const answers = (block: BlockDefinition) =>
    pairs.map(([left = false, right = false]) => runBlock(block, makeFakeWorld(), { left, right }));
  expect(answers(and)).toEqual([true, false, false, false]);
  expect(answers(or)).toEqual([true, true, true, false]);
  expect(answers(xor)).toEqual([false, true, true, false]);
  expect(runBlock(not, makeFakeWorld(), { value: true })).toBe(false);
});

test('equal compares numbers and exact fractions by size, and other values as text, so 3 equals "3"', () => {
  const world = makeFakeWorld();
  expect(runBlock(equal, world, { left: makeFraction(1, 2), right: 0.5 })).toBe(true);
  expect(runBlock(equal, world, { left: 3, right: '3' })).toBe(true);
  expect(runBlock(equal, world, { left: 'cat', right: 'dog' })).toBe(false);
});

test('not-equal is yes when the values are different', () => {
  expect(runBlock(notEqual, makeFakeWorld(), { left: 'cat', right: 'dog' })).toBe(true);
  expect(runBlock(notEqual, makeFakeWorld(), { left: true, right: 'yes' })).toBe(false);
});

test('less, more, at-most and at-least compare two numbers, also when they are equal', () => {
  const answers = [less, more, atMost, atLeast].map((block) =>
    [1, 2, 3].map((left) => runBlock(block, makeFakeWorld(), { left, right: 2 })),
  );
  expect(answers).toEqual([
    [true, false, false],
    [false, false, true],
    [true, true, false],
    [false, true, true],
  ]);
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
