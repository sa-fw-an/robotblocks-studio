import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ImportSongService, SongReader } from '../../import-song/services';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so its need is a stand-in that keeps the readers (03 §13).
function startWithOnlyItsNeeds(readers: SongReader[]) {
  const service: Pick<ImportSongService, 'addReader' | 'instrumentOf' | 'drumOf'> = {
    addReader: (reader) => readers.push(reader),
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
  const readers: SongReader[] = [];
  const kernel = await startWithOnlyItsNeeds(readers);

  expect(kernel.turnedOff).toEqual([]);
  expect(readers.map((reader) => reader.extensions)).toEqual([['.mid', '.midi']]);
});

test('its reader says a file that is not MIDI is not MIDI', async () => {
  const readers: SongReader[] = [];
  await startWithOnlyItsNeeds(readers);

  const read = readers[0]?.read(new TextEncoder().encode('not music'));

  expect(read).toEqual({ problem: 'notMidi' });
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startWithOnlyItsNeeds([]);

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
