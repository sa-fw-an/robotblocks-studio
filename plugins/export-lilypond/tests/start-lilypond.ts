import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import contents from '../main';
import info from '../plugin';

// A plugin's tests may not import another plugin, so each need is an empty stand-in.
function standIn(name: string) {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve({}) };
}

/** Starts this plugin with empty stand-ins for its needs, and settings kept in a map. */
export function startWithOnlyItsNeeds() {
  const settings = new Map<string, PlainValue>();
  return startPlugins({
    catalog: [
      standIn('music'),
      standIn('score'),
      standIn('logic'),
      { info, load: () => Promise.resolve(contents) },
    ],
    chosen: ['music', 'score', 'logic', info.name],
    base: {
      ...makeBaseStandIns(),
      readSetting: (fullName, setting) => settings.get(fullName) ?? setting.default,
      changeUserSetting: (fullName, value) => settings.set(fullName, value),
    },
    reportError: (error) => {
      throw error;
    },
  });
}
