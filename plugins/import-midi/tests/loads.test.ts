import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { PluginApi } from '@rbs/plugin-api';
import type { ImportSongService, SongFileType } from '../../import-song/services';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so its need is a stand-in that keeps the readers,
// and the api each was added with (03 §13).
function startWithOnlyItsNeeds(readers: SongFileType[], readerApis: PluginApi[] = []) {
  const service: Pick<ImportSongService, 'addReader' | 'instrumentOf' | 'drumOf'> = {
    addReader: (reader, readerApi) => {
      readers.push(reader);
      readerApis.push(readerApi);
    },
    instrumentOf: () => 'sound.piano',
    drumOf: () => 'kick',
  };
  const label = { name: 'import-song', version: 1, api: PLUGIN_API_VERSION, title: '' };
  return startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      {
        info: { ...label, description: '', needs: [] },
        load: () =>
          Promise.resolve({
            start: (api) => {
              api.services.provide('import-song', service);
            },
          }),
      },
    ],
    chosen: [info.name],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

test('the plugin loads with only its needs and adds a reader of .mid and .midi files', async () => {
  const readers: SongFileType[] = [];
  const kernel = await startWithOnlyItsNeeds(readers);

  expect(kernel.turnedOff).toEqual([]);
  expect(readers.map((reader) => reader.extensions)).toEqual([['.mid', '.midi']]);
});

test('its reader says a file that is not MIDI is not MIDI', async () => {
  const readers: SongFileType[] = [];
  await startWithOnlyItsNeeds(readers);

  const read = readers[0]?.read(new TextEncoder().encode('not music'));

  expect(read).toEqual({ problem: 'notMidi' });
});

test('it adds its reader with its own api, so its problems are said in its words and its files open from the app', async () => {
  const readerApis: PluginApi[] = [];
  const kernel = await startWithOnlyItsNeeds([], readerApis);

  expect(readerApis).toEqual([kernel.apiFor('import-midi')]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds([]);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
