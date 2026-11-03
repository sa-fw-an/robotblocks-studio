import { expect, test } from 'vitest';
import { defineBlock, firstFreeName, followRenames } from '../src/index';
import type { Project } from '../src/index';

const EMPTY: Project = {
  format: 1,
  id: 'p1',
  title: '',
  created: '',
  modified: '',
  app: '0.1.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

const USE_BLOCK = defineBlock({
  name: 'use',
  palette: 'sea',
  shape: 'command',
  slots: { kind: { type: 'pick.kind', default: 'old' } },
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
    project: EMPTY,
    incoming: { ...EMPTY, blocks },
    assetIds: new Map<string, string>(),
    findBlock: () => USE_BLOCK,
  };

  const slots = followRenames(incoming, 'pick.kind', new Map([['old', 'new']]));

  expect(slots).toEqual([
    { block: 'a1', slot: 'kind', value: 'new' },
    { block: 'a2', slot: 'kind', value: 'new' },
  ]);
});
