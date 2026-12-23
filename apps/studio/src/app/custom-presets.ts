import { listBaseSettings, settingValue } from '@rbs/app';
import type { PresetActions, UserSettings } from '@rbs/app';
import { makeCustomPreset, readPresetFile, writePresetFile } from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { PlainObject, SettingDefinition } from '@rbs/plugin-api';
import { withoutShippedId } from '../presets/shipped-presets';
import type { PluginSet } from './plugin-set';

// Theme and language are each person's own, the same in every preset, so a preset never carries them.
const PERSONAL_SETTINGS = ['app.theme', 'app.language'];

// The settings a teacher can hand on: the App's and the plugins' that are kept per user, not per project.
function listSharedSettings(pluginSet: PluginSet): [string, SettingDefinition][] {
  const plugins = pluginSet.read().base.kernel.registry.settings;
  return [...listBaseSettings([]), ...plugins].filter(
    ([fullName, definition]) =>
      definition.scope === 'user' && !PERSONAL_SETTINGS.includes(fullName),
  );
}

// The teacher's own values go on top of the preset's, grouped by owner like a preset file.
function withTeacherSettings(preset: Preset, pluginSet: PluginSet, userSettings: UserSettings) {
  const userValues = userSettings.read();
  const settings: Record<string, PlainObject> = structuredClone(preset.settings);
  for (const [fullName, definition] of listSharedSettings(pluginSet)) {
    const stored = userValues[fullName];
    if (stored === undefined || settingValue(definition, stored) !== stored) continue;
    const owner = pluginOfName(fullName);
    settings[owner] = { ...settings[owner], [definition.name]: stored };
  }
  return { ...preset, settings };
}

/** Saving and opening teachers' presets, joined to the plugin set, since switching preset rebuilds the app. */
export function makePresetActions(pluginSet: PluginSet, userSettings: UserSettings): PresetActions {
  return {
    save(name) {
      const { preset, changes } = pluginSet.read();
      const custom = makeCustomPreset(preset, changes, name);
      return writePresetFile(withTeacherSettings(custom, pluginSet, userSettings));
    },
    open(text) {
      const preset = withoutShippedId(readPresetFile(text));
      return {
        name: preset.name,
        switchTo: () => {
          pluginSet.openPreset(preset);
        },
      };
    },
  };
}
