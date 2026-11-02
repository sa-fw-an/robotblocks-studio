import type { PluginApi } from '@rbs/plugin-api';

// A plugin finds only its own words (09 §9), so this one keeps the shipped plugins' titles.
/** The title of the plugin a block belongs to, like `Music` for `music`; an unknown plugin shows its own name. */
export function pluginTitle(api: PluginApi, plugin: string): string {
  const key = `plugins.${plugin}`;
  const words = api.text.find(key);
  return words.endsWith(key) ? plugin : words;
}
