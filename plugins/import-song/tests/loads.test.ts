import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { ImportSongService, SongReader } from '../services';

// A plugin's tests may not import another plugin, so each need is a stand-in (03 §13).
function standIn(name: string, standInContents: PluginContents = {}): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', { palettes: [{ name: 'tools', color: 'tools' }] }),
      ...['music', 'drums', 'sound', 'logic'].map((name) => standIn(name)),
    ],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads and starts with only its needs, with its tool and tool block', async () => {
  const kernel = await startWithOnlyItsNeeds();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.tools.has('import-song.import')).toBe(true);
  expect(kernel.registry.blocks.has('import-song.import-music')).toBe(true);
});

test('a reader added to the service is listed for the window', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const service = kernel.apiFor(info.name).services.get<ImportSongService>('import-song');
  const reader: SongReader = {
    extensions: ['.abc'],
    read: () => ({ songs: [] }),
    findText: (key) => key,
    announce: () => undefined,
  };

  service.addReader(reader);

  expect(service.listReaders()).toEqual([reader]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
