import { listFileOpeners, makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PluginContents } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { ImportSongService } from '../services';

// A plugin's tests may not import another plugin, so each need is a stand-in.
function standIn(name: string, standInContents: PluginContents = {}): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve(standInContents) };
}

// The score service's General MIDI table gives full drum names, like `drums.snare` for 38.
const scoreStandIn = standIn('score', {
  start(api) {
    api.services.provide('score', {
      instrumentOf: () => 'sound.violin',
      drumOf: () => 'drums.snare',
      drumOfKeyAt: (_key: number, placed: string) => placed,
    });
  },
});

function startWithOnlyItsNeeds() {
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools', { palettes: [{ name: 'tools', color: 'tools' }] }),
      ...['music', 'drums', 'sound', 'logic'].map((name) => standIn(name)),
      scoreStandIn,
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
  const api = kernel.apiFor(info.name);
  const service = api.services.get<ImportSongService>('import-song');

  service.addReader({ extensions: ['.abc'], read: () => ({ songs: [] }) }, api);

  expect(service.listReaders().map((reader) => reader.extensions)).toEqual([['.abc']]);
});

test("an added reader's file opener is added with the reader plugin's own api", async () => {
  const kernel = await startWithOnlyItsNeeds();
  const api = kernel.apiFor(info.name);
  const service = api.services.get<ImportSongService>('import-song');

  service.addReader({ extensions: ['.abc'], read: () => ({ songs: [] }) }, api);

  const openers = listFileOpeners(kernel.registry);
  expect(openers.map(({ plugin, opener }) => [plugin, opener.extensions])).toEqual([
    [info.name, ['.abc']],
  ]);
});

test('the General MIDI lookups give a drum as a drum slot saves it, like `snare`', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const service = kernel.apiFor(info.name).services.get<ImportSongService>('import-song');

  expect(service.instrumentOf(40)).toBe('sound.violin');
  expect(service.drumOf(38)).toBe('snare');
  expect(service.drumOfKeyAt(41, 'tom')).toBe('tom');
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
