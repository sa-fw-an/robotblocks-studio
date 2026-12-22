// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { isBlankProject } from '../src/storage/blank-project';
import type { FirstBlocks } from '../src/storage/index';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

function swimAt(id: string): FirstBlocks {
  return {
    stacks: [{ top: id, x: 24, y: 24 }],
    blocks: { [id]: { name: 'sea.swim', slots: { far: 4 } } },
  };
}

async function startWithFirstBlocks() {
  const started = await startStorage(undefined, () => swimAt('first'));
  await started.storage.openLastProject();
  return started;
}

test('a new project starts with the first blocks, and Undo has nothing to take away', async () => {
  const { program } = await startWithFirstBlocks();

  program.undo();

  expect(program.read().stacks).toHaveLength(1);
  expect(program.canUndo()).toBe(false);
});

test('a project with only its first blocks is blank until the first change', async () => {
  const { program, source } = await startWithFirstBlocks();
  expect(isBlankProject(program.read())).toBe(true);

  source.apply(addSwim('b1'));
  await messagesDelivered();

  expect(isBlankProject(program.read())).toBe(false);
});

test('a project with only its first blocks is still blank after a reload', async () => {
  const { database } = await startWithFirstBlocks();

  const second = await startStorage(database);
  await second.storage.openLastProject();

  expect(second.program.read().stacks).toHaveLength(1);
  expect(isBlankProject(second.program.read())).toBe(true);
});

test('New after a change keeps the changed project and starts another with first blocks', async () => {
  const { program, source, storage } = await startWithFirstBlocks();
  source.apply(addSwim('b1'));

  await storage.newProject();

  expect(Object.keys(program.read().blocks)).toEqual(['first']);
  expect(await storage.listProjects()).toHaveLength(2);
});

test('New on an emptied project with no title puts the first blocks in it', async () => {
  const { program, storage } = await startWithFirstBlocks();
  const { id } = program.read();
  program.apply({
    label: 'Delete',
    source: 'user',
    changes: [
      { kind: 'removeStack', index: 0, stack: { top: 'first', x: 24, y: 24 } },
      { kind: 'removeBlock', id: 'first', block: { name: 'sea.swim', slots: { far: 4 } } },
    ],
    focus: [],
  });

  await storage.newProject();

  expect(program.read().id).toBe(id);
  expect(Object.keys(program.read().blocks)).toEqual(['first']);
});

test('giveFirstBlocks swaps the blocks of an untouched project, and leaves a changed one alone', async () => {
  let id = 'first';
  const { program, storage } = await startStorage(undefined, () => swimAt(id));
  await storage.openLastProject();

  id = 'second';
  await storage.giveFirstBlocks();
  expect(Object.keys(program.read().blocks)).toEqual(['second']);

  program.apply(addSwim('b1'));
  id = 'third';
  await storage.giveFirstBlocks();
  expect(Object.keys(program.read().blocks).toSorted()).toEqual(['b1', 'second']);
});
