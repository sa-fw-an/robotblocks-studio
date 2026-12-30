import { readSaveFile, writeSaveFile } from '@rbs/program';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeSavePoint } from '../../../plugins/save-points/make-save-point';
import { restoreSavePoint } from '../../../plugins/save-points/restore-save-point';
import type { Base } from '../src/start-base';
import { openProject, readTestFile, startTestBase } from './test-base';

const keepNothing = () => Promise.resolve();
const MADE = new Date('2026-12-14T10:00:00Z');

// Save files as the App makes and reads them, without the browser's storage: no added files.
function useSaveFiles(base: Base): void {
  base.setStorage({
    saveFile: () => {
      const assetFiles = new Map<string, Uint8Array>();
      return Promise.resolve(writeSaveFile({ projectText: base.program.save(), assetFiles }));
    },
    readFile: (bytes) => {
      const { project } = base.program.check(readSaveFile(bytes).projectText);
      return Promise.resolve({ project });
    },
    openAsNew: () => Promise.reject(new Error('This storage opens nothing')),
    replaceOpen: () => Promise.reject(new Error('This storage opens nothing')),
  });
}

async function startDice() {
  const base = await startTestBase(['logic', 'save-points']);
  useSaveFiles(base);
  openProject(base, readTestFile('projects/dice.json'));
  return { base, api: base.kernel.apiFor('save-points') };
}

// The user changes the project after the save point: the first repeat goes from 5 to 9 times.
function changeProject(api: PluginApi): void {
  api.program.apply({
    label: 'test.change',
    source: 'user',
    changes: [{ kind: 'setSlot', id: 'a1', slot: 'times', before: 5, after: 9 }],
    focus: [],
  });
}

test('restoring a save point brings back the project as it was', async () => {
  const { api } = await startDice();
  const saved = structuredClone(api.program.read());
  const { saveFile } = await makeSavePoint(api, 'five rolls', MADE);
  changeProject(api);

  const problem = await restoreSavePoint(api, saveFile, keepNothing);

  expect(problem).toBeUndefined();
  expect(api.program.read().blocks).toEqual(saved.blocks);
  expect(api.program.read().stacks).toEqual(saved.stacks);
});

test('one undo after a restore brings back the work from before it', async () => {
  const { base, api } = await startDice();
  const { saveFile } = await makeSavePoint(api, 'five rolls', MADE);
  changeProject(api);
  const changed = structuredClone(api.program.read());

  await restoreSavePoint(api, saveFile, keepNothing);
  base.program.undo();

  expect(api.program.read().blocks).toEqual(changed.blocks);
  expect(api.program.read().blocks.a1?.slots?.times).toBe(9);
});

test('in a live room, undo after a restore still works once someone else changed another block', async () => {
  const { base, api } = await startDice();
  const { saveFile } = await makeSavePoint(api, 'five rolls', MADE);
  changeProject(api);
  const shared = base.program.share({ seq: 0, onWaiting: () => undefined });
  await restoreSavePoint(api, saveFile, keepNothing);
  // The server gives back the restore, then the other person's change to the second repeat.
  const [restored] = shared.waiting();
  const change = { kind: 'setSlot', id: 'b1', slot: 'times', before: 5, after: 3 };
  const theirs = { label: 'test.change', source: 'user', changes: [change], focus: [] };
  shared.receive([
    { isMine: true, step: restored?.step },
    { isMine: false, step: theirs },
  ]);

  base.program.undo();

  expect(api.program.read().blocks.a1?.slots?.times).toBe(9);
  expect(api.program.read().blocks.b1?.slots?.times).toBe(3);
});

// A plugin whose version 2 renames its saved data, as a real upgrade step would.
const tide = {
  info: {
    name: 'tide',
    version: 2,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
    needs: [],
  },
  load: () =>
    Promise.resolve(
      definePlugin({
        upgrades: [
          {
            to: 2,
            run: (project) => {
              project.pluginData.tide = { height: project.pluginData.tide ?? null };
            },
          },
        ],
      }),
    ),
};

test('a save point made before an upgrade step is restored upgraded', async () => {
  const base = await startTestBase(['logic', 'save-points', 'tide'], [tide]);
  useSaveFiles(base);
  openProject(base, readTestFile('projects/dice.json'));
  const api = base.kernel.apiFor('save-points');
  const projectText = JSON.stringify({
    ...base.program.read(),
    plugins: [{ name: 'tide', version: 1 }],
    pluginData: { tide: 3 },
  });
  const saveFile = writeSaveFile({ projectText, assetFiles: new Map() });

  await restoreSavePoint(api, saveFile, keepNothing);

  expect(api.program.read().pluginData.tide).toEqual({ height: 3 });
});
