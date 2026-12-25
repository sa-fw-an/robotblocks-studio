import { expect, test } from 'vitest';
import { levelOf, levelsByStack, nextLevel } from '../level';

test('the bar follows decibels: full at the loudest, empty in silence and under -48 dB', () => {
  expect(levelOf(1)).toBe(1);
  expect(levelOf(10 ** (-24 / 20))).toBeCloseTo(0.5);
  expect(levelOf(0.001)).toBe(0);
  expect(levelOf(0)).toBe(0);
  expect(levelOf(4)).toBe(1);
});

test('the bar rises at once and falls a little at a time, never under empty', () => {
  expect(nextLevel(0.2, 0.9, 0.1)).toBe(0.9);
  expect(nextLevel(0.9, 0, 0.1)).toBeCloseTo(0.75);
  expect(nextLevel(0.1, 0, 5)).toBe(0);
});

test('a stack shows the loudest of its threads, and a thread of no stack shows nowhere', () => {
  const waves = [
    { thread: 1, wave: Float32Array.from([0, 0.1]) },
    { thread: 2, wave: Float32Array.from([-1, 0]) },
    { thread: 3, wave: Float32Array.from([1]) },
  ];

  const levels = levelsByStack(waves, (thread) => (thread === 3 ? undefined : 's1'));

  expect([...levels]).toEqual([['s1', 1]]);
});
