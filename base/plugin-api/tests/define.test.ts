import { expect, test } from 'vitest';
import { START_MOUTH, defineBlock, definePlugin, mouthsOf } from '../src/index';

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

test('a Start has one mouth, do; a holder has the mouths it lists; a command has none', () => {
  const start = defineBlock({ name: 'go', palette: 'p', shape: 'start', trigger: 'play' });
  const holder = defineBlock({
    name: 'if',
    palette: 'p',
    shape: 'holder',
    mouths: ['then', 'else'],
    run: () => undefined,
  });
  const command = defineBlock({ name: 'say', palette: 'p', shape: 'command' });

  expect(mouthsOf(start)).toEqual([START_MOUTH]);
  expect(START_MOUTH).toBe('do');
  expect(mouthsOf(holder)).toEqual(['then', 'else']);
  expect(mouthsOf(command)).toEqual([]);
});
