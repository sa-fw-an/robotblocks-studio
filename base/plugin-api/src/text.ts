/** Finding words in the current language. */
export type TextApi = {
  /** The words for one of this plugin's text keys: `printed.label` finds `logic.printed.label`. Falls back to English, then to the key. */
  find(key: string): string;
  /** The title of any plugin, like `Logic` for `logic`, in the current language. An unknown plugin gives its own name. */
  pluginTitle(plugin: string): string;
  /** The words for a text key of any plugin, like `repeat.help` of `logic`, in the current language, then English. Undefined when it has none. */
  findOf(plugin: string, key: string): string | undefined;
};
