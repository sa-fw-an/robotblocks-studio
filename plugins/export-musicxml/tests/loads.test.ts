import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so each need is an empty stand-in.
function standIn(name: string) {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve({}) };
}

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [
      standIn('music'),
      standIn('score'),
      standIn('logic'),
      { info, load: () => Promise.resolve(contents) },
    ],
    chosen: ['music', 'score', 'logic', info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads with only its needs and adds its exporter to the Export list', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.exporters.get('export-musicxml.musicxml')?.extension).toBe('musicxml');
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
