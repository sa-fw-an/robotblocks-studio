import type { PluginApi } from './api';
import type { PieceButtonState } from './pieces';

/** An item a plugin adds to the project menu, like "Save points…". The menu closes, then `act` runs. */
export type ProjectMenuItemDefinition = {
  name: string;
  // Full text keys: the item's name, like `save-points.open`, and the one line of help under it.
  label: string;
  help: string;
  // The name of one of the base's icons, shown at the item's start. An unknown name shows the plain plugin icon.
  icon?: string;
  // The base calls it each time the menu opens, then shows the item as each `show` says: ready, greyed or hidden.
  // It gives back a function that stops watching.
  watchItem?: (api: PluginApi, show: (state: PieceButtonState) => void) => () => void;
  act(api: PluginApi): void;
};
