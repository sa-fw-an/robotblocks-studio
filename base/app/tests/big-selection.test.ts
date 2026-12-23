// @vitest-environment happy-dom
import type { ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeDeleteManyStep } from '../src/editor/block-steps';
import { listSelectedTops } from '../src/editor/selection';
import { makeToyProject, makeToyWorld } from './editor-test-base';

// Work done once for each pair of blocks takes far longer than a test may, so these tests would time out.
const BLOCK_COUNT = 5000;

function makeOneBigStack() {
  const blocks: Record<string, ProjectBlock> = {};
  for (let index = 0; index < BLOCK_COUNT; index += 1) {
    const isLast = index === BLOCK_COUNT - 1;
    blocks[`s${index}`] = { name: 'toy.tag', ...(isLast ? {} : { next: `s${index + 1}` }) };
  }
  return makeToyProject(blocks, [{ top: 's0', x: 0, y: 0 }]);
}

test('5,000 blocks can be deleted in one step, and undone', async () => {
  const project = makeOneBigStack();
  const { source } = await makeToyWorld(project);

  source.apply(makeDeleteManyStep(project, ['s0']));
  expect(source.read().blocks).toEqual({});
  source.undo();

  expect(Object.keys(source.read().blocks)).toHaveLength(BLOCK_COUNT);
});

test('with 5,000 rows of a stack selected, only its first block is a top', () => {
  const project = makeOneBigStack();

  expect(listSelectedTops(project, Object.keys(project.blocks))).toEqual(['s0']);
});
