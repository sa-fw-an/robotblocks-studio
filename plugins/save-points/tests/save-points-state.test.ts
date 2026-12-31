// @vitest-environment happy-dom
import { listReplaceKeepers, makeBaseStandIns } from '@rbs/kernel';
import type { Project } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import { restoreSavePoint } from '../restore-save-point';
import { openSavePointStorage } from '../save-point-database';
import {
  addSavePoint,
  deleteSavePoint,
  findSavePointsState,
  loadSavePoints,
  restoreFrom,
} from '../save-points-state';
import { makeFakeIndexedDb } from './fake-indexed-db';

afterEach(() => {
  vi.unstubAllGlobals();
});

function projectWithId(id: string): Project {
  return { ...EMPTY_PROJECT, id };
}

// The plugin, started on a fake browser database, with an open project a test can swap.
async function startSavePoints() {
  vi.stubGlobal('indexedDB', makeFakeIndexedDb().indexedDB);
  const open = { project: projectWithId('p1') };
  const base = makeBaseStandIns();
  base.program = { ...base.program, read: () => open.project, apply: () => undefined };
  base.files.saveFile = () => Promise.resolve(new Uint8Array([1, 2, 3]));
  base.files.readFile = () => Promise.resolve({ project: open.project });
  base.notify = () => undefined;
  base.findText = (fullKey) =>
    ({
      'save-points.beforeOpening': 'Before {title}',
      'save-points.beforeRestoring': 'Before restoring {name}',
    })[fullKey] ?? fullKey;
  const kernel = await startWithBase(
    [{ info, load: () => Promise.resolve(contents) }],
    [info.name],
    base,
  );
  const state = findSavePointsState(kernel.apiFor('save-points'));
  await loadSavePoints(state);
  return { state, open, kernel };
}

async function namesStoredFor(projectId: string): Promise<string[]> {
  const savePoints = await (await openSavePointStorage()).list(projectId);
  return savePoints.map((savePoint) => savePoint.name);
}

test('deleting two save points quickly deletes both', async () => {
  const { state } = await startSavePoints();
  for (const name of ['a', 'b', 'c']) await addSavePoint(state, name);
  const [first, second] = state.shown.savePoints.filter((savePoint) => savePoint.name !== 'b');

  await Promise.all([
    deleteSavePoint(state, first?.id ?? ''),
    deleteSavePoint(state, second?.id ?? ''),
  ]);

  expect(await namesStoredFor('p1')).toEqual(['b']);
  expect(state.shown.savePoints.map((savePoint) => savePoint.name)).toEqual(['b']);
});

test('Restore tells other plugins which project came back, and from when', async () => {
  const { state, kernel } = await startSavePoints();
  await addSavePoint(state, 'verse');
  const heard: unknown[] = [];
  kernel.messages.on('save-points.restored', (message) => heard.push(message.data));
  const [savePoint] = state.shown.savePoints;
  if (savePoint === undefined) throw new Error('No save point was made');

  await restoreFrom(state, savePoint);

  expect(heard).toEqual([{ projectId: 'p1', made: savePoint.made }]);
});

test('a save point made just before another project opens stays with its own project', async () => {
  const { state, open } = await startSavePoints();
  open.project = projectWithId('p2');
  await addSavePoint(state, 'p2 verse');
  open.project = projectWithId('p1');
  await loadSavePoints(state);

  const adding = addSavePoint(state, 'p1 chorus');
  open.project = projectWithId('p2');
  await Promise.all([adding, loadSavePoints(state)]);

  expect(await namesStoredFor('p1')).toEqual(['p1 chorus']);
  expect(await namesStoredFor('p2')).toEqual(['p2 verse']);
  expect(state.shown.savePoints.map((savePoint) => savePoint.name)).toEqual(['p2 verse']);
});

test("deleting a project deletes its save points, and no other project's", async () => {
  const { state, open, kernel } = await startSavePoints();
  await addSavePoint(state, 'p1 verse');
  open.project = projectWithId('p2');
  await addSavePoint(state, 'p2 verse');

  kernel.messages.send('app.projectDeleted', { id: 'p1' });

  await vi.waitFor(async () => {
    expect(await namesStoredFor('p1')).toEqual([]);
  });
  expect(await namesStoredFor('p2')).toEqual(['p2 verse']);
});

test('storage that failed to open is tried again on the next load', async () => {
  const { state } = await startSavePoints();
  state.storage = undefined;
  vi.stubGlobal('indexedDB', {
    open: () => {
      throw new Error('No storage here');
    },
  });
  await loadSavePoints(state);
  vi.stubGlobal('indexedDB', makeFakeIndexedDb().indexedDB);

  await loadSavePoints(state);

  expect(state.shown.status).toBe('ready');
});

test('Replace keeps a save point of the old project first, named after the project coming in', async () => {
  const { kernel } = await startSavePoints();
  const [keep] = listReplaceKeepers(kernel.registry);

  await keep?.({ title: 'Ca$$h' });

  expect(await namesStoredFor('p1')).toEqual(['Before Ca$$h']);
});

test('restoring changes nothing when another project opens while the save point is read, or the work kept', async () => {
  const { open, kernel } = await startSavePoints();
  const apply = vi.fn();
  const api = kernel.apiFor('save-points');
  api.program.apply = apply;

  const keepWork = vi.fn(() => Promise.resolve());
  const restoring = restoreSavePoint(api, new Uint8Array([1]), keepWork);
  open.project = projectWithId('p2');
  expect(await restoring).toBe('otherOpen');
  expect(keepWork).not.toHaveBeenCalled();

  const openAnother = () => {
    open.project = projectWithId('p3');
    return Promise.resolve();
  };
  expect(await restoreSavePoint(api, new Uint8Array([1]), openAnother)).toBe('otherOpen');
  expect(apply).not.toHaveBeenCalled();
});

// A save point called "verse", then a project with work in it.
async function startWithNewerWork() {
  const started = await startSavePoints();
  await addSavePoint(started.state, 'verse');
  const [savePoint] = started.state.shown.savePoints;
  if (savePoint === undefined) throw new Error('No save point was made');
  const stacks = [{ top: 'b1', x: 0, y: 0 }];
  started.open.project = { ...projectWithId('p1'), stacks };
  const apply = vi.fn();
  started.kernel.apiFor('save-points').program.apply = apply;
  return { ...started, savePoint, apply };
}

test('Restore keeps the work before it as a save point first', async () => {
  const { state, savePoint } = await startWithNewerWork();

  await restoreFrom(state, savePoint);

  expect(await namesStoredFor('p1')).toEqual(['Before restoring verse', 'verse']);
});

test('a restore changes nothing when the work before it can not be kept', async () => {
  const { kernel, state, savePoint, apply } = await startWithNewerWork();
  kernel.apiFor('save-points').files.saveFile = () => Promise.reject(new Error('full'));

  await expect(restoreFrom(state, savePoint)).rejects.toThrow('full');

  expect(apply).not.toHaveBeenCalled();
});
