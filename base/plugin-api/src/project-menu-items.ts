import type { PluginApi } from './api';

/** An item a plugin adds to the project menu, like "Save points…". The menu closes, then `act` runs. */
export type ProjectMenuItemDefinition = {
  name: string;
  // Full text keys: the item's name, like `save-points.open`, and the one line of help under it.
  label: string;
  help: string;
  // The name of one of the base's icons, shown at the item's start. An unknown name shows the plain plugin icon.
  icon?: string;
  act(api: PluginApi): void;
};
