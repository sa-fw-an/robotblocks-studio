import { listFileOpeners, makeBaseStandIns } from '@rbs/kernel';
import { expect, test } from 'vitest';
import {
  makePlugin,
  makeServicePlugin,
  startWithBase,
} from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import type { ImportSongService } from '../services';

// The score service's General MIDI table gives full drum names, like `drums.snare` for 38.
const scoreStandIn = makeServicePlugin('score', {
  score: {
    instrumentOf: () => 'sound.violin',
    drumOf: () => 'drums.snare',
    drumOfKeyAt: (_key: number, placed: string) => placed,
  },
});

// A made-up drum, which shares its place with the snare and reads back only from its own head.
const place = { step: 'C', octave: 5, lilypondName: 'snare' };
const drumsStandIn = makeServicePlugin('drums', {
  'drums.names': {
    listWritten: () => [
      {
        instrument: 'drums.high-tom',
        place: { ...place, step: 'E', head: 'normal', reads: 'any-head', isOnKitStaffOnly: true },
      },
      { instrument: 'drums.frog', place: { ...place, head: 'diamond', reads: 'own-head' } },
      { instrument: 'drums.snare', place: { ...place, head: 'normal', reads: 'any-head' } },
    ],
  },
});

function startWithOnlyItsNeeds() {
  return startWithBase(
    [
      { info, load: () => Promise.resolve(contents) },
      makePlugin('tools', { contents: { palettes: [{ name: 'tools', color: 'tools' }] } }),
      ...['music', 'sound', 'logic'].map((name) => makePlugin(name)),
      drumsStandIn,
      scoreStandIn,
    ],
    [info.name],
    makeBaseStandIns(),
  );
}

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

test('a drum the drums plugin adds is read from its staff place, by its own head', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const service = kernel.apiFor(info.name).services.get<ImportSongService>('import-song');

  expect(service.drumOnStaff('C', 5, 'diamond', false)).toBe('frog');
  expect(service.drumOnStaff('C', 5, '', false)).toBe('snare');
});

test('a drum only the five-line drum staff has is not read from a one-line staff', async () => {
  const kernel = await startWithOnlyItsNeeds();
  const service = kernel.apiFor(info.name).services.get<ImportSongService>('import-song');

  expect(service.drumOnStaff('E', 5, 'normal', false)).toBe('high-tom');
  expect(service.drumOnStaff('E', 5, 'normal', true)).toBe('kick');
});
