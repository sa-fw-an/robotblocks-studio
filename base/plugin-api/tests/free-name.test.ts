import { expect, test } from 'vitest';
import { defineBlock, firstFreeName, followRenames } from '../src/index';
import { EMPTY_PROJECT } from './empty-project';

const USE_BLOCK = defineBlock({
  name: 'use',
  palette: 'sea',
  shape: 'command',
  slots: { kind: { type: 'pick.kind', default: 'old' } },
});

const WORDS_BLOCK = defineBlock({
  name: 'words',
  palette: 'sea',
  shape: 'value',
  gives: 'text',
  plain: true,
  slots: { value: { type: 'text', default: 'old' } },
  run: (_ctx, { value }) => value,
});

test('a free word is kept as it is', () => {
  expect(firstFreeName('go', () => false)).toBe('go');
});

test('a taken word gets the first free number after it', () => {
  const taken = new Set(['go', 'go1', 'go3']);

  expect(firstFreeName('go', (name) => taken.has(name))).toBe('go2');
});

test('followRenames sets each incoming slot of the type whose text was renamed, saved or default', () => {
  const blocks = {
    a1: { name: 'sea.use', slots: { kind: 'old' } },
    a2: { name: 'sea.use' },
    a3: { name: 'sea.use', slots: { kind: 'other' } },
  };
  const incoming = {
    way: 'merge' as const,
    project: EMPTY_PROJECT,
    incoming: { ...EMPTY_PROJECT, blocks },
    assetIds: new Map<string, string>(),
    findBlock: () => USE_BLOCK,
  };

  const slots = followRenames(incoming, 'pick.kind', new Map([['old', 'new']]));

  expect(slots).toEqual([
    { block: 'a1', slot: 'kind', value: 'new' },
    { block: 'a2', slot: 'kind', value: 'new' },
  ]);
});

test('followRenames sets the words of a plain text block plugged into a slot of the type, and of no other', () => {
  const blocks = {
    a1: { name: 'sea.use', slots: { kind: { block: 'w1' } } },
    w1: { name: 'sea.words', slots: { value: 'old' } },
    a2: { name: 'sea.use', slots: { kind: { block: 'w2' } } },
    w2: { name: 'sea.words' },
    w3: { name: 'sea.words', slots: { value: 'old' } },
  };
  const findBlock = (name: string) => (name === 'sea.use' ? USE_BLOCK : WORDS_BLOCK);

  const slots = followRenames(
    { incoming: { ...EMPTY_PROJECT, blocks }, findBlock },
    'pick.kind',
    new Map([['old', 'new']]),
  );

  expect(slots).toEqual([
    { block: 'w1', slot: 'value', value: 'new' },
    { block: 'w2', slot: 'value', value: 'new' },
  ]);
});
