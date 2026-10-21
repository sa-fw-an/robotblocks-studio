/** The Plugin API version. A plugin built for another version is not loaded (03 §9.1). */
export const PLUGIN_API_VERSION = 1;

/** The label in a plugin's plugin.ts: plain values only, read before the plugin's code (03 §4.1). */
export type PluginInfo = {
  name: string;
  version: number;
  api: number;
  title: string;
  description: string;
  icon?: string;
  needs: string[];
  optionalNeeds?: string[];
};
