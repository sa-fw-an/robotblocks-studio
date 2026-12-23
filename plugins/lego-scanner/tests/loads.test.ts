import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';

function standIn(name: string, standInContents: PluginContents): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

// The camera is an optional need, so it is left out: the plugin must start without it.
function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', { palettes: [{ name: 'tools', color: 'tools' }] }),
      standIn('music', {}),
      standIn('sound', {}),
      standIn('drums', {}),
      standIn('logic', {}),
    ],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads and starts with only its needs, without the camera', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.tools.has('lego-scanner.scanner')).toBe(true);
  expect(kernel.registry.blocks.has('lego-scanner.lego-scanner')).toBe(true);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
