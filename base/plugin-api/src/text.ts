/** Finding words in the current language (09 §9). */
export type TextApi = {
  /** The words for one of this plugin's text keys: `printed.label` finds `logic.printed.label`. Falls back to English, then to the key (09 §9.2). */
  find(key: string): string;
  /** The title of any plugin, like `Logic` for `logic`, in the current language. An unknown plugin gives its own name. */
  pluginTitle(plugin: string): string;
};
