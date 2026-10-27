import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { EnsembleService } from '../services';

// Two start blocks named Yertle, then one named Myrtle.
function makeProject(): Project {
  const made = '2026-10-22T00:00:00Z';
  const start = (name: string) => ({ name: 'logic.start', slots: { name } });
  return {
    ...{ format: 1, id: 'p_test', title: '', created: made, modified: made, app: '' },
    ...{ plugins: [], settings: {}, pluginData: {}, assets: [] },
    stacks: ['s1', 's2', 's3'].map((top) => ({ top, x: 0, y: 0 })),
    blocks: { s1: start('Yertle'), s2: start('Yertle'), s3: start('Myrtle') },
  };
}

async function startWithProject() {
  const base = makeBaseStandIns();
  base.program = { ...base.program, read: makeProject };
  const logic = { name: 'logic', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      { info: { ...logic, needs: [] }, load: () => Promise.resolve({}) },
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  const api = kernel.apiFor(info.name);
  return { kernel, api, names: api.services.get<EnsembleService>('ensemble') };
}

// Messages arrive after the current step (03 §7).
const messagesDelivered = () => Promise.resolve();

test('the ensemble service names turtles as the ensemble blocks do: the second Yertle is "Yertle 2"', async () => {
  const { names } = await startWithProject();

  expect(names.memberName('s1')).toBe('Yertle');
  expect(names.memberName('s2')).toBe('Yertle 2');
  expect(names.memberName('s3')).toBe('Myrtle');
  expect(names.memberName('not-a-start')).toBeUndefined();
});

test('a set name in the live run names the turtle for the service too, until the next Play', async () => {
  const { kernel, api, names } = await startWithProject();

  kernel.messages.sendFromRun({ name: 'ensemble.renamed', data: { stack: 's3', name: 'Speedy' } });
  await messagesDelivered();
  expect(names.memberName('s3')).toBe('Speedy');

  contents.run?.reset?.(api, { isHeadless: false });
  expect(names.memberName('s3')).toBe('Myrtle');
});
