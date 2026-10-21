import type { PlainObject } from '@rbs/plugin-api';

// Text files load like plugin code: only for the plugins that are on, never in the entry file (09 §9.1, 10 §3.2).
const textLoaders = import.meta.glob<unknown>('../../../../plugins/*/text/*.json', {
  import: 'default',
});

const TEXT_PATH = /\/plugins\/([^/]+)\/text\/([^/]+)\.json$/;

/** Each plugin's words, by language, then by plugin name: `{ en: { logic: {...} } }`. */
export type PluginWords = Record<string, Record<string, PlainObject>>;

// A text file is checked once it arrives, because it is data from outside the code.
function readWords(fileText: unknown, path: string): PlainObject {
  if (typeof fileText !== 'object' || fileText === null || Array.isArray(fileText)) {
    throw new Error(`${path} is not a words file`);
  }
  // Checked just above: a JSON file that is an object holds plain values only.
  return fileText as PlainObject;
}

/** Loads the text files of the chosen plugins for these languages (09 §9.1). */
export async function loadPluginWords(
  plugins: readonly string[],
  languages: readonly string[],
): Promise<PluginWords> {
  const words: PluginWords = Object.fromEntries(languages.map((language) => [language, {}]));
  for (const [path, load] of Object.entries(textLoaders)) {
    const [, plugin = '', language = ''] = TEXT_PATH.exec(path) ?? [];
    const forLanguage = words[language];
    if (!plugins.includes(plugin) || forLanguage === undefined) continue;
    forLanguage[plugin] = readWords(await load(), path);
  }
  return words;
}
