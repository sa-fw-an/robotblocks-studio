import { expect, test } from 'vitest';
import { makeFragments } from '../src/editor/fragments';
import { makeTrash, putInTrash, restoreAll } from '../src/editor/trash';
import { makeUserSettings } from '../src/storage/user-settings';
import { makeToyProject, makeToyWorld } from './editor-test-base';
import { makeMemoryDatabase } from './memory-database';

// A save format number no version of the app has written yet.
const NEWER_FORMAT = 9999;

async function worldWithTrash() {
  const project = makeToyProject({ s0: { name: 'toy.say', slots: { words: 'hi' } } }, [
    { top: 's0', x: 0, y: 0 },
  ]);
  const world = await makeToyWorld(project);
  const fragments = makeFragments({
    setup: world.setup,
    readProject: () => world.source.read(),
    storedAssetHashes: () => Promise.resolve(new Set()),
    reportProblems: () => undefined,
  });
  const trash = makeTrash(world.source, makeUserSettings(makeMemoryDatabase()));
  const goodText = fragments.copy(world.source.read(), ['s0']);
  const item = { top: 's0', blockName: 'toy.say', count: 1, at: { x: 0, y: 0 }, deletedAt: 0 };
  putInTrash(trash, { ...item, text: goodText });
  // An item a newer version of the app wrote, in another tab, can't be read back.
  const newerText = goodText.replace(/"format": *\d+/, `"format":${String(NEWER_FORMAT)}`);
  putInTrash(trash, { ...item, top: 's1', text: newerText });
  return { world, fragments, trash };
}

test('Restore all with an item that cannot be read keeps every item in the trash', async () => {
  const { world, fragments, trash } = await worldWithTrash();

  await expect(restoreAll(trash, { source: world.source, fragments })).rejects.toThrow(
    'newerFormat',
  );

  expect(trash.getState().items.map((item) => item.top)).toEqual(['s1', 's0']);
});
