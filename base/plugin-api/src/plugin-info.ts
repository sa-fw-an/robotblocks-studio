/** The Plugin API version. A plugin built for another version is not loaded. */
export const PLUGIN_API_VERSION = 2;

/** The heading Settings › Blocks and tools lists a plugin under: blocks, tool windows, files, or the app itself. */
export type PluginGroup = 'blocks' | 'tools' | 'files' | 'app';

/** The label in a plugin's plugin.ts: plain values only, read before the plugin's code. */
export type PluginInfo = {
  name: string;
  version: number;
  api: number;
  title: string;
  description: string;
  // The name of one of the base's icons, shown beside the plugin's name. An unknown name shows the plain plugin icon (puzzle).
  icon?: string;
  needs: string[];
  optionalNeeds?: string[];
  // The server feature this plugin needs to work, like `planet`. Without it the plugin still loads.
  serverFeature?: string;
  // The names in a page address whose links this plugin opens, like `id` in `?id=rain-song`. Such a link turns it on.
  linkNames?: string[];
  // The heading Settings › Blocks and tools lists it under. A plugin with none goes under Other, last.
  group?: PluginGroup;
};
