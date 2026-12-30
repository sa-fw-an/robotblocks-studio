// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { hasSearch, inWordOrder } from '../src/window/word-order';

test('inWordOrder puts items A to Z by their words, ignoring big and small letters', () => {
  const tools = ['oscilloscope', 'Live score', 'meter tool', 'Arpeggio'];

  expect(inWordOrder(tools, (tool) => tool)).toEqual([
    'Arpeggio',
    'Live score',
    'meter tool',
    'oscilloscope',
  ]);
});

test('hasSearch matches part of the words, big or small letters alike, and ignores spaces around the search', () => {
  expect(hasSearch('Live score', ' SCORE ')).toBe(true);
  expect(hasSearch('Live score', 'paint')).toBe(false);
});

test('hasSearch matches typed words that stand apart, in any order', () => {
  expect(hasSearch('Clear the drawing after a stop', 'stop drawing')).toBe(true);
  expect(hasSearch('Clear the drawing after a stop', 'stop painting')).toBe(false);
});
