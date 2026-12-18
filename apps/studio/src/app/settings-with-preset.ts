import type { UserSettings } from '@rbs/app';
import type { Preset } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';
import { presetValuesByFullName } from '../joined-settings';
import type { PluginSet } from './plugin-set';

type Values = Readonly<Record<string, PlainValue>>;

// A user value of null was reset in Settings, so the preset's value shows through it again.
function joinValues(userValues: Values, preset: Preset): Values {
  const joined = { ...presetValuesByFullName(preset.settings) };
  for (const [name, value] of Object.entries(userValues)) {
    if (value !== null || joined[name] === undefined) joined[name] = value;
  }
  return joined;
}

/** The user's settings with the preset's values underneath, so the window shows the preset's look until the user changes it. */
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
