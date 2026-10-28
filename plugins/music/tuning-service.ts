import type { PluginApi } from '@rbs/plugin-api';
import info from './plugin';
import type { MusicTuningService } from './services';
import { CUSTOM_TEMPERAMENT_SETTING } from './settings';
import { ratiosOf, readCustomRatios } from './temperaments';

function wordsOf(text: string): string[] {
  return text.trim().split(/[\s,]+/);
}

/** Makes the `music.tuning` service, which reads and changes the project's custom temperament (07 §8). */
export function makeTuningService(api: PluginApi): MusicTuningService {
  const readCustomText = () => api.settings.read(CUSTOM_TEMPERAMENT_SETTING);
  return {
    ratiosOf: (name) => ratiosOf(name, readCustomText()),
    // A saved list that can't be read plays as equal temperament, so the tool starts again from the default.
    customRatios: () => {
      const text = readCustomText();
      return wordsOf(
        readCustomRatios(text) === undefined ? CUSTOM_TEMPERAMENT_SETTING.default : text,
      );
    },
    customRatiosChange: (ratios) => {
      const after = ratios.join(' ');
      if (readCustomRatios(after) === undefined) return undefined;
      const saved = api.program.read().settings[info.name]?.[CUSTOM_TEMPERAMENT_SETTING.name];
      return {
        kind: 'setSetting',
        plugin: info.name,
        setting: CUSTOM_TEMPERAMENT_SETTING.name,
        before: saved,
        after,
      };
    },
  };
}
