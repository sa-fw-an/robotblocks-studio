import type { PluginApi } from './api';

/** A button a plugin adds to Settings › Project, like "Start the guided tour". Settings closes, then `act` runs (09 §5). */
export type SettingsActionDefinition = {
  name: string;
  // A full text key, like `tour.start`.
  label: string;
  act(api: PluginApi): void;
};
