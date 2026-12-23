// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { emptyTrash, makeTrash, putInTrash, takeOutOfTrash } from '../src/editor/trash';
import type { Trash, TrashItem } from '../src/editor/trash';
import { readKeptTrash } from '../src/editor/trash-keeping';
import { startStorage } from './storage-base';
import { addSwim } from './test-base';

function trashItem(top: string): TrashItem {
  return { text: '{}', top, blockName: 'sea.swim', count: 1, at: { x: 10, y: 20 }, deletedAt: 5 };
}

async function startWithTrash() {
  const started = await startStorage();
  await started.storage.openLastProject();
  const trash = makeTrash(started.source, started.storage.appStorage);
  await loaded(trash);
  return { ...started, trash };
}

async function loaded(trash: Trash): Promise<void> {
  await vi.waitFor(() => {
    expect(trash.getState().projectId).toBeDefined();
  });
}

// A new trash on the same storage is what the page makes after a reload.
async function trashAfterReload(started: Awaited<ReturnType<typeof startWithTrash>>) {
  const trash = makeTrash(started.source, started.storage.appStorage);
  await loaded(trash);
  return trash.getState().items.map((item) => item.top);
}

test('a deleted stack is still in the trash after a reload', async () => {
  const started = await startWithTrash();

  putInTrash(started.trash, trashItem('b1'));

  await vi.waitFor(async () => {
    expect(await trashAfterReload(started)).toEqual(['b1']);
  });
});

test('Delete forever and Empty trash change the kept trash too', async () => {
  const started = await startWithTrash();
  putInTrash(started.trash, trashItem('b1'));
  putInTrash(started.trash, trashItem('b2'));

  takeOutOfTrash(started.trash, started.trash.getState().items[0] ?? trashItem('none'));
  await vi.waitFor(async () => {
    expect(await trashAfterReload(started)).toEqual(['b1']);
  });
  emptyTrash(started.trash);

  await vi.waitFor(async () => {
    expect(await trashAfterReload(started)).toEqual([]);
  });
});

test('each project keeps its own trash', async () => {
  const started = await startWithTrash();
  const firstId = started.program.read().id;
  putInTrash(started.trash, trashItem('b1'));
  started.program.apply(addSwim('b2'));

  await started.storage.newProject();
  await loaded(started.trash);
  expect(started.trash.getState().items).toEqual([]);
  await started.storage.openProject(firstId);

  await vi.waitFor(() => {
    expect(started.trash.getState().items.map((item) => item.top)).toEqual(['b1']);
  });
});

test('deleting a project deletes its kept trash', async () => {
  const started = await startWithTrash();
  const firstId = started.program.read().id;
  putInTrash(started.trash, trashItem('b1'));
  await vi.waitFor(async () => {
    expect(await readKeptTrash(started.storage.appStorage, firstId)).toHaveLength(1);
  });

  await started.storage.deleteProject(firstId);

  expect(await started.storage.appStorage.readViewState(firstId)).toBeUndefined();
});

test('keeping the trash leaves the rest of the view state alone', async () => {
  const started = await startWithTrash();
  const id = started.program.read().id;
  await started.storage.appStorage.writeViewState(id, { zoom: 2 });

  putInTrash(started.trash, trashItem('b1'));

  await vi.waitFor(async () => {
    expect(await started.storage.appStorage.readViewState(id)).toMatchObject({ zoom: 2 });
    expect(await readKeptTrash(started.storage.appStorage, id)).toHaveLength(1);
  });
});

test('a damaged kept item is left out, and the good ones still load', async () => {
  const started = await startWithTrash();
  const id = started.program.read().id;
  const damaged = { ...trashItem('b2'), count: 'two' };

  await started.storage.appStorage.writeViewState(id, { trash: [trashItem('b1'), damaged] });

  expect((await readKeptTrash(started.storage.appStorage, id)).map((item) => item.top)).toEqual([
    'b1',
  ]);
});

test('the trash keeps the last 100 deletes, and the oldest drops off', async () => {
  const started = await startWithTrash();

  for (let number = 0; number <= 100; number++) {
    putInTrash(started.trash, trashItem(`b${String(number)}`));
  }

  const { items } = started.trash.getState();
  expect(items).toHaveLength(100);
  expect(items[0]?.top).toBe('b100');
  expect(items.at(-1)?.top).toBe('b1');
});

test('a delete of more than 100 stacks is all still in the trash after a reload', async () => {
  const started = await startWithTrash();
  const items = [...Array(120).keys()].map((number) => trashItem(`b${String(number)}`));

  putInTrash(started.trash, ...items);

  await vi.waitFor(async () => {
    expect(await trashAfterReload(started)).toHaveLength(120);
  });
});

// The trash is written again each time its list is a new one.
test('an undo that moves nothing in or out of the trash leaves its list as it is', async () => {
  const started = await startWithTrash();
  started.program.apply(addSwim('b1'));
  const { items } = started.trash.getState();

  started.program.undo();
  await loaded(started.trash);

  expect(started.trash.getState().items).toBe(items);
});
