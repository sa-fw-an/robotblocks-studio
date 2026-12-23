import { expect, test } from 'vitest';
import { findParentLink, listBlocksFrom, listChain } from '../src/index';
import type { Project } from '../src/index';

function makeProject(blocks: Project['blocks']): Project {
  return {
    format: 1,
    id: 'p1',
    title: 'Test',
    created: '2026-12-15T00:00:00Z',
    modified: '2026-12-15T00:00:00Z',
    app: '0.1.0',
    plugins: [],
    blocks,
    stacks: [{ top: 'b1', x: 0, y: 0 }],
    settings: {},
    pluginData: {},
    assets: [],
  };
}

// b1 holds b2 in its mouth, and b3 hangs below b2.
const PROJECT = makeProject({
  b1: { name: 'test.start', inside: { do: 'b2' } },
  b2: { name: 'test.say', next: 'b3' },
  b3: { name: 'test.say' },
});

test('listChain follows next from the first block to the last', () => {
  expect(listChain(PROJECT, 'b2')).toEqual(['b2', 'b3']);
  expect(listChain(PROJECT, undefined)).toEqual([]);
});

test('listBlocksFrom gives the blocks in a mouth before the block below', () => {
  const project = makeProject({
    b1: { name: 'test.repeat', inside: { do: 'b2' }, next: 'b3' },
    b2: { name: 'test.say' },
    b3: { name: 'test.wait' },
  });

  const names = listBlocksFrom(project, 'b1').map(({ block }) => block.name);

  expect(names).toEqual(['test.repeat', 'test.say', 'test.wait']);
});

test('findParentLink finds the block above or around a block, and nothing for a stack top', () => {
  expect(findParentLink(PROJECT, 'b3')).toEqual({ parent: 'b2', place: { kind: 'next' } });
  expect(findParentLink(PROJECT, 'b2')).toEqual({
    parent: 'b1',
    place: { kind: 'mouth', mouth: 'do' },
  });
  expect(findParentLink(PROJECT, 'b1')).toBeUndefined();
});
