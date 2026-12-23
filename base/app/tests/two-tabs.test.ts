// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { makeEmptyProject } from '@rbs/program';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

const FIRST_BLOCKS = {
  stacks: [{ top: 'first', x: 24, y: 24 }],
  blocks: { first: { name: 'sea.swim', slots: { far: 4 } } },
};

// Both tabs open one blank project. Then the first tab changes it and saves, and the second does nothing.
async function startTwoTabs() {
  const first = await startStorage();
  await first.storage.openLastProject();
  const otherId = first.program.read().id;
  await first.storage.renameProject(otherId, 'Waves');
  await first.storage.newProject();
  const sharedId = first.program.read().id;
  const second = await startStorage(first.database, () => FIRST_BLOCKS);
  await second.storage.openLastProject();
  first.source.apply(addSwim('b1'));
  await messagesDelivered();
  await first.storage.flush();
  return { first, second, otherId, sharedId };
}

async function startAndReadShared(
  act: (tabs: Awaited<ReturnType<typeof startTwoTabs>>) => unknown,
) {
  const tabs = await startTwoTabs();
  expect(tabs.second.program.read().id).toBe(tabs.sharedId);
  await act(tabs);
  return tabs.first.storage.readStoredProject(tabs.sharedId);
}

test('opening another project in a second tab keeps what the first tab saved', async () => {
  const kept = await startAndReadShared(({ second, otherId }) =>
    second.storage.openProject(otherId),
  );

  expect(kept?.blocks.b1).toBeDefined();
});

test('New in a second tab keeps what the first tab saved', async () => {
  const kept = await startAndReadShared(({ second }) => second.storage.newProject());

  expect(kept?.blocks.b1).toBeDefined();
});

test('a new plugin set in a second tab keeps what the first tab saved', async () => {
  const kept = await startAndReadShared(({ second }) => second.storage.giveFirstBlocks());

  expect(kept?.blocks.b1).toBeDefined();
});

test('an example opened in a second tab keeps what the first tab saved', async () => {
  const now = '2020-01-01T00:00:00Z';
  const example = makeEmptyProject({ id: 'p_example', title: 'Swim', now, appVersion: '0.1.0' });

  const kept = await startAndReadShared(({ second }) =>
    second.storage.openExample(JSON.stringify(example), () => Promise.resolve(undefined)),
  );

  expect(kept?.blocks.b1).toBeDefined();
});

test('Export all in a second tab exports what the first tab saved', async () => {
  const { second, sharedId } = await startTwoTabs();

  const backup = await second.storage.exportAll();

  const other = await startStorage();
  await other.storage.importBackup(backup, () => Promise.resolve('replace'));
  const exported = await other.storage.readStoredProject(sharedId);
  expect(exported?.blocks.b1).toBeDefined();
});
