import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

// The released block names. Released names never change, so this list only grows.
const HEAP_BLOCKS = [
  'push',
  'pop',
  'index',
  'set-entry',
  'length',
  'is-empty',
  'empty',
  'reverse',
  'heap',
  'show-heap',
  'save-heap',
  'set-heap',
  'load-heap',
  'load-heap-from-web',
  'save-heap-to-web',
];
const DICTIONARY_BLOCKS = [
  'set',
  'get',
  'dictionary',
  'show-dictionary',
  'save-dictionary',
  'set-dictionary',
  'load-dictionary',
];

function namesIn(palette: string): string[] {
  return blocks.filter((block) => block.palette === palette).map((block) => block.name);
}

test('every heap and dictionary block exists, in its palette, by its exact name', () => {
  expect(namesIn('heap')).toEqual(HEAP_BLOCKS);
  expect(namesIn('dictionary')).toEqual(DICTIONARY_BLOCKS);
});
