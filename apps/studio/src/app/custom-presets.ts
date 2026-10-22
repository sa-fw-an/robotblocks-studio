import { makeCustomPreset, readPresetFile, writePresetFile } from '@rbs/kernel';
import type { PresetActions } from '@rbs/app';
import type { PluginSet } from './plugin-set';

/** Saving and opening teachers' presets, joined to the plugin set, since switching preset rebuilds the app (03 §11.5). */
export function makePresetActions(pluginSet: PluginSet): PresetActions {
  return {
    save(name) {
      const { preset, changes } = pluginSet.read();
      return writePresetFile(makeCustomPreset(preset, changes, name));
    },
    open(text) {
      const preset = readPresetFile(text);
      return {
        name: preset.name,
        switchTo: () => {
          pluginSet.openPreset(preset);
        },
      };
    },
  };
}
