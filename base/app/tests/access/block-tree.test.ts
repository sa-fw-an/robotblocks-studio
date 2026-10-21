import { expect, test } from 'vitest';
import { mapPlaces } from '../../src/access/block-places';
import { findFirstBlock, findNextFocus } from '../../src/access/block-tree';
import type { BlockTree } from '../../src/access/block-tree';
import { startSeaProject } from './sea-project';

async function makeTree(): Promise<BlockTree> {
  const sea = await startSeaProject();
  const project = sea.program.read();
  const findBlock = (fullName: string) => sea.lookUp(fullName)?.definition;
  return { project, places: mapPlaces(project, findBlock), findBlock };
}

test('down and up walk the blocks of the same row', async () => {
  const tree = await makeTree();

  expect(findNextFocus(tree, { block: 'a1' }, 'down')).toEqual({ block: 'l1' });
  expect(findNextFocus(tree, { block: 'l1' }, 'up')).toEqual({ block: 'a1' });
  expect(findNextFocus(tree, { block: 'l1' }, 'down')).toBeUndefined();
});

test('right goes inside: first the slots, then the blocks in each mouth', async () => {
  const tree = await makeTree();

  expect(findNextFocus(tree, { block: 'w1' }, 'inside')).toEqual({ block: 'w1', slot: 'test' });
  expect(findNextFocus(tree, { block: 'w1', slot: 'test' }, 'down')).toEqual({ block: 'c1' });
  expect(findNextFocus(tree, { block: 'c1' }, 'down')).toEqual({ block: 'c2' });
});

test('right on a slot holding a Value goes to that Value', async () => {
  const tree = await makeTree();

  expect(findNextFocus(tree, { block: 'b1', slot: 'far' }, 'inside')).toEqual({ block: 'v1' });
});

test('left goes out to the block, or the slot, that holds this one', async () => {
  const tree = await makeTree();

  expect(findNextFocus(tree, { block: 'b1' }, 'outside')).toEqual({ block: 'l1' });
  expect(findNextFocus(tree, { block: 'v1' }, 'outside')).toEqual({ block: 'b1', slot: 'far' });
  expect(findNextFocus(tree, { block: 's1' }, 'outside')).toBeUndefined();
});

test('home and end go to the first and last block of the whole stack', async () => {
  const tree = await makeTree();

  expect(findNextFocus(tree, { block: 'a1' }, 'stackStart')).toEqual({ block: 's1' });
  expect(findNextFocus(tree, { block: 'a1' }, 'stackEnd')).toEqual({ block: 'b1' });
});

test('ctrl down and up walk the stacks in reading order, top to bottom', async () => {
  const tree = await makeTree();

  expect(findNextFocus(tree, { block: 'a1' }, 'nextStack')).toEqual({ block: 'w1' });
  expect(findNextFocus(tree, { block: 'w1' }, 'nextStack')).toEqual({ block: 'd1' });
  expect(findNextFocus(tree, { block: 'd1' }, 'previousStack')).toEqual({ block: 'w1' });
});

test('the first block a keyboard user lands on is the top of the first stack', async () => {
  const tree = await makeTree();

  expect(findFirstBlock(tree.project)).toBe('s1');
});

test('levels and places in a row follow the nesting', async () => {
  const tree = await makeTree();

  expect(tree.places.get('s1')).toMatchObject({ level: 1, row: ['s1'] });
  expect(tree.places.get('l1')).toMatchObject({ level: 2, row: ['a1', 'l1'] });
  expect(tree.places.get('v1')).toMatchObject({ level: 4, holder: { block: 'b1', slot: 'far' } });
});
