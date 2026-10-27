import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so its need is a stand-in (03 §13).
const musicStandIn = {
  info: {
    name: 'music',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
    needs: [],
  },
  load: () => Promise.resolve({}),
};

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }, musicStandIn],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
});

test('the plugin adds one exporter, "MIDI file", for .mid files', async () => {
  const kernel = await startWithOnlyItsNeeds();

  const exporter = kernel.registry.exporters.get('export-midi.midi');

  expect(exporter).toMatchObject({
    label: 'export-midi.label',
    extension: 'mid',
    mimeType: 'audio/midi',
  });
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
