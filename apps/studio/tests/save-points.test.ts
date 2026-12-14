import type { PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeSavePoint } from '../../../plugins/save-points/make-save-point';
import { restoreSavePoint } from '../../../plugins/save-points/restore-save-point';
import { openProject, readTestFile, startTestBase } from './test-base';

const MADE = new Date('2026-12-14T10:00:00Z');

async function startDice() {
  const base = await startTestBase(['logic', 'save-points']);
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
  const { savePoint, files } = await makeSavePoint(api, 'five rolls', MADE);
  changeProject(api);

  const isRestored = await restoreSavePoint(api, savePoint, files);

  expect(isRestored).toBe(true);
  expect(api.program.read().blocks).toEqual(savePoint.project.blocks);
  expect(api.program.read().stacks).toEqual(savePoint.project.stacks);
});

test('one undo after a restore brings back the work from before it', async () => {
  const { base, api } = await startDice();
  const { savePoint, files } = await makeSavePoint(api, 'five rolls', MADE);
  changeProject(api);
  const changed = structuredClone(api.program.read());

  await restoreSavePoint(api, savePoint, files);
  base.program.undo();

  expect(api.program.read().blocks).toEqual(changed.blocks);
  expect(api.program.read().blocks.a1?.slots?.times).toBe(9);
});
