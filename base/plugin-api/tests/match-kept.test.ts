import { expect, test } from 'vitest';
import { matchKept } from '../src';

test('a key that stayed keeps its place, and a changed one has none', () => {
  expect(matchKept(['kick', 'snare'], ['bell', 'snare', 'tom'])).toEqual([undefined, 1, undefined]);
});

test('a key that moved is found where it was', () => {
  expect(matchKept(['kick', 'snare', 'tom'], ['tom', 'kick'])).toEqual([2, 0]);
});

test('two of the same key each match their own, never the same one twice', () => {
  expect(matchKept(['kick', 'snare'], ['snare', 'snare'])).toEqual([undefined, 1]);
  expect(matchKept(['snare', 'snare'], ['kick', 'snare', 'snare'])).toEqual([undefined, 1, 0]);
  const moved = matchKept(['snare', 'snare'], ['kick', 'bell', 'snare', 'snare']);
  expect(moved).toEqual([undefined, undefined, 0, 1]);
});
