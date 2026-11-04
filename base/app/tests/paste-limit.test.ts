import { expect, test } from 'vitest';
import type { ProjectBlock, Stack } from '@rbs/plugin-api';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { makeFragments } from '../src/editor/fragments';
import { makeTrash, putInTrash, restoreFromTrash } from '../src/editor/trash';
import { makeUserSettings } from '../src/storage/user-settings';
import { describeOpenReport } from '../src/window/open-report';
import type { ReportedProblem } from '../src/window/open-report';
import { makeToyProject, makeToyWorld } from './editor-test-base';
import { makeMemoryDatabase } from './memory-database';

// A toy project with `count` loose say blocks, each a stack of its own.
async function worldWithBlocks(count: number) {
  const blocks: Record<string, ProjectBlock> = {};
  const stacks: Stack[] = [];
  for (let index = 0; index < count; index += 1) {
    blocks[`s${String(index)}`] = { name: 'toy.say', slots: { words: 'hi' } };
    stacks.push({ top: `s${String(index)}`, x: 0, y: index * 40 });
  }
  const world = await makeToyWorld(makeToyProject(blocks, stacks));
  const reports: (readonly ReportedProblem[])[] = [];
  const fragments = makeFragments({
    setup: world.setup,
    readProject: () => world.source.read(),
    storedAssetHashes: () => Promise.resolve(new Set()),
    reportProblems: (problems) => reports.push(problems),
  });
  // Two blocks to paste: copies of the first two stacks.
  const twoBlocks = fragments.copy(world.source.read(), ['s0', 's1']);
  return { world, fragments, reports, twoBlocks };
}

test('a paste over the 50,000 block limit adds nothing and says why', async () => {
  const { world, fragments, reports, twoBlocks } = await worldWithBlocks(49_999);
  const before = world.source.read();

  const step = await fragments.paste(twoBlocks, { x: 0, y: 0 }, 'editor.steps.paste');

  expect(step).toBeUndefined();
  expect(world.source.read()).toBe(before);
  expect(reports).toEqual([[{ kind: 'tooManyBlocks' }]]);
});

test('a paste up to the block limit still works', async () => {
  const { fragments, reports, twoBlocks } = await worldWithBlocks(49_998);

  const step = await fragments.paste(twoBlocks, { x: 0, y: 0 }, 'editor.steps.paste');

  expect(step).toBeDefined();
  expect(reports).toEqual([]);
});

test('a restore refused at the block limit leaves the item in the trash', async () => {
  const { world, fragments, twoBlocks } = await worldWithBlocks(49_999);
  const trash = makeTrash(world.source, makeUserSettings(makeMemoryDatabase()));
  const item = { text: twoBlocks, top: 's0', blockName: 'toy.say', count: 2, at: { x: 0, y: 0 } };
  putInTrash(trash, { ...item, deletedAt: 0 });

  await restoreFromTrash(trash, trash.getState().items[0] ?? { ...item, deletedAt: 0 }, {
    source: world.source,
    fragments,
  });

  expect(trash.getState().items).toHaveLength(1);
});

test('the open report says the block limit in plain words', () => {
  const plugins = { title: String, isInCatalog: () => true };
  const words = describeOpenReport([{ kind: 'tooManyBlocks' }], makeFindText({}, english), plugins);

  expect(words).toEqual(['Nothing was added: a project can hold at most 50,000 blocks.']);
});
