import type { UserSettings } from '@rbs/app';
import type { Preset } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import { presetValuesByFullName } from '../joined-settings';
import type { PluginSet } from './plugin-set';

type Values = Readonly<Record<string, PlainValue>>;

function joinValues(userValues: Values, preset: Preset): Values {
  return { ...presetValuesByFullName(preset.settings), ...userValues };
}

/** The user's settings with the preset's values underneath, so the window shows the preset's look until the user changes it (03 §12, 09 §8.1). */
export function withPresetUnderneath(
  userSettings: UserSettings,
  pluginSet: PluginSet,
): UserSettings {
  let userValues = userSettings.read();
  let preset = pluginSet.read().preset;
  let joined = joinValues(userValues, preset);
  // Joined again only when a part changed, so a view that compares values sees the same object.
  function read(): Values {
    if (userValues !== userSettings.read() || preset !== pluginSet.read().preset) {
      userValues = userSettings.read();
      preset = pluginSet.read().preset;
      joined = joinValues(userValues, preset);
    }
    return joined;
  }
  return {
    read,
    subscribe(listener) {
      const stopUser = userSettings.subscribe(listener);
      const stopPreset = pluginSet.subscribe(listener);
      return () => {
        stopUser();
        stopPreset();
      };
    },
    change: (name, value) => userSettings.change(name, value),
  };
}
