import type { PluginApi } from './api';

type ShortcutBasics = {
  name: string;
  // Alt and one letter or digit, with Shift if wanted, written like `Alt+E` or `Alt+Shift+2`. The key is
  // found by where it sits on the keyboard, so it works with any layout.
  keys: string;
  // A full text key with `keys` (the keys as Help shows them) and `action` under it, like `stage.shortcuts.clear`.
  text: string;
};

/** A keyboard shortcut a plugin gives, listed in Help › Keyboard shortcuts. The base's own keys always win.
    It either runs code, or saves the project with one of the plugin's exporters, as Export does. */
export type ShortcutDefinition = ShortcutBasics &
  ({ run(api: PluginApi): void } | { exporter: string });
