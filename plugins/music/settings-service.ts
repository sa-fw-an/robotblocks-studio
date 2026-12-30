import type { PluginApi } from '@rbs/plugin-api';
import type { MusicSettingsService } from './services';
import {
  A4_SETTING,
  INSTRUMENT_SETTING,
  KEY_SETTING,
  MODE_SETTING,
  TEMPO_SETTING,
} from './settings';
import { meterOfSetting } from './thread-state';

/** Makes the `music.settings` service: the project's starting music settings, read as music plays them. */
export function makeSettingsService(api: PluginApi): MusicSettingsService {
  return {
    startingMusic: () => ({
      tempo: api.settings.read(TEMPO_SETTING),
      meter: meterOfSetting(api.settings),
      key: { tonic: api.settings.read(KEY_SETTING), mode: api.settings.read(MODE_SETTING) },
      instrument: api.settings.read(INSTRUMENT_SETTING),
      a4: api.settings.read(A4_SETTING),
    }),
  };
}
