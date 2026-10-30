import type { Change, PluginApi, SettingDefinition } from '@rbs/plugin-api';
import info from './plugin';
import type { CustomTemperament, MusicTuningService } from './services';
import {
  CUSTOM_OCTAVE_SETTING,
  CUSTOM_TEMPERAMENT_SETTING,
  readCustomTemperament,
} from './settings';
import { ratiosOf, readCustomRatios } from './temperaments';

function wordsOf(text: string): string[] {
  return text.trim().split(/[\s,]+/);
}

function setSetting(api: PluginApi, setting: SettingDefinition, after: string): Change {
  const saved = api.program.read().settings[info.name]?.[setting.name];
  return { kind: 'setSetting', plugin: info.name, setting: setting.name, before: saved, after };
}

/** Makes the `music.tuning` service, which reads and changes the project's custom temperament (07 §8). */
export function makeTuningService(api: PluginApi): MusicTuningService {
  return {
    ratiosOf: (name) => ratiosOf(name, readCustomTemperament(api.settings)),
    // A saved temperament that can't be read plays as equal temperament, so the tool starts again from the default.
    customTemperament: () => {
      const saved = readCustomTemperament(api.settings);
      const custom =
        readCustomRatios(saved) === undefined
          ? { ratios: CUSTOM_TEMPERAMENT_SETTING.default, octave: CUSTOM_OCTAVE_SETTING.default }
          : saved;
      return { ratios: wordsOf(custom.ratios), octave: custom.octave.trim() };
    },
    // The octave is only written when it changes, so a project that never changes it keeps 2/1 by default.
    customTemperamentChanges: ({ ratios, octave }: CustomTemperament) => {
      const after = { ratios: ratios.join(' '), octave };
      if (readCustomRatios(after) === undefined) return undefined;
      const changes = [setSetting(api, CUSTOM_TEMPERAMENT_SETTING, after.ratios)];
      if (octave !== api.settings.read(CUSTOM_OCTAVE_SETTING)) {
        changes.push(setSetting(api, CUSTOM_OCTAVE_SETTING, octave));
      }
      return changes;
    },
  };
}
