import { makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import type { Base } from '../src/start-base';
import { makeTestPlugin, startTestBase } from './test-base';

const SAVED = new Uint8Array([1, 2, 3]);

// Storage that gives back the same save file, and reads every file as damaged.
function handOverStorage(base: Base): void {
  base.setStorage({
    saveFile: () => Promise.resolve(SAVED),
    readFile: () => Promise.resolve({ problem: 'damaged' }),
    openAsNew: () => Promise.reject(new Error('This storage opens nothing')),
    replaceOpen: () => Promise.reject(new Error('This storage opens nothing')),
  });
}

async function startSea() {
  const sea = makeTestPlugin('sea', [], {});
  return startTestBase(['logic', 'sea'], [sea]);
}

const { actions: NO_ACTIONS } = makeBaseStandIns();

test("a plugin's api.files.saveFile reaches the App's storage, and keeps reaching it after a rebuild", async () => {
  const base = await startSea();
  handOverStorage(base);

  const before = await base.kernel.apiFor('sea').files.saveFile();
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  const after = await rebuilt.kernel.apiFor('sea').files.saveFile();

  expect([before, after]).toEqual([SAVED, SAVED]);
});

test("a plugin's api.files.readFile reaches the App's storage", async () => {
  const base = await startSea();
  handOverStorage(base);

  expect(await base.kernel.apiFor('sea').files.readFile(SAVED)).toEqual({ problem: 'damaged' });
});

test("a plugin's api.files.openProject reaches the window's way of opening files", async () => {
  const base = await startSea();
  const opened: string[] = [];
  base.setWindowParts({
    actions: NO_ACTIONS,
    blocksPicture: () => '',
    openProject: (file) => {
      opened.push(file.title);
      return Promise.resolve(true);
    },
  });

  await base.kernel.apiFor('sea').files.openProject({ bytes: SAVED, title: 'Rain' });

  expect(opened).toEqual(['Rain']);
});

test("a plugin's api.files.openProject asked before the window draws waits for the window's opener", async () => {
  const base = await startSea();
  const opened: string[] = [];

  const opening = base.kernel.apiFor('sea').files.openProject({ bytes: SAVED, title: 'Rain' });
  base.setWindowParts({
    actions: NO_ACTIONS,
    blocksPicture: () => '',
    openProject: (file) => {
      opened.push(file.title);
      return Promise.resolve(true);
    },
  });

  expect(await opening).toBe(true);
  expect(opened).toEqual(['Rain']);
});

test("a plugin's api.files.blocksPicture reaches the window's drawing of a project that is not open", async () => {
  const base = await startSea();
  base.setWindowParts({
    actions: NO_ACTIONS,
    openProject: () => Promise.resolve(false),
    blocksPicture: (project) => `<svg>${project.title}</svg>`,
  });
  const other = { ...base.program.read(), title: 'Rain' };

  expect(base.kernel.apiFor('sea').files.blocksPicture(other)).toBe('<svg>Rain</svg>');
});
