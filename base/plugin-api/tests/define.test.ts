import { expect, test } from 'vitest';
import { defineBlock, definePlugin } from '../src/index';

test('defineBlock gives back the block it was given', () => {
  const block = {
    name: 'say',
    palette: 'extras',
    shape: 'command',
    slots: { words: { type: 'text', default: 'hello' } },
  } as const;

  expect(defineBlock(block)).toBe(block);
});

test('a block that never pauses may give back its value without a generator', () => {
  const block = defineBlock({
    name: 'two',
    palette: 'number',
    shape: 'value',
    gives: 'number',
    run: () => 2,
  });

  expect(block.shape).toBe('value');
});

test('definePlugin gives back the plugin contents it was given', () => {
  const contents = { messages: ['printed'] };

  expect(definePlugin(contents)).toBe(contents);
});
