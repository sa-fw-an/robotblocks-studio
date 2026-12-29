import { makeApiStandIns } from '@rbs/kernel';
import type { PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { SoundNamesService, SoundService } from '../../sound/services';
import { INSTRUMENT_SETTING } from '../settings';

const NAMES: Record<string, string> = { 'sound.violin': 'violin', 'sound.flute': 'flute' };

// Only the two services the setting asks for.
function makeSoundApi(): PluginApi {
  const sound: Pick<SoundService, 'listTunedInstruments'> = {
    listTunedInstruments: () => ['sound.violin', 'sound.flute'],
  };
  const names: Pick<SoundNamesService, 'nameOf'> = {
    nameOf: (instrument) => NAMES[instrument] ?? instrument,
  };
  // Cast: the setting asks this fake only for `sound` and `sound.names`, by their types.
  const findService = (name: string) => (name === 'sound.names' ? names : sound) as never;
  return {
    ...makeApiStandIns(),
    services: { provide: () => undefined, get: findService, find: findService },
  };
}

test('the instrument setting offers every tuned sound by its name, A to Z', () => {
  const options = INSTRUMENT_SETTING.pickFrom(makeSoundApi());

  expect(options).toEqual([
    { value: 'sound.flute', label: 'flute' },
    { value: 'sound.violin', label: 'violin' },
  ]);
});
