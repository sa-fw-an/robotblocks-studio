import type { PlainObject } from '@rbs/plugin-api';

// Text files are never in the entry file: the build puts every plugin's words for one language in one file.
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

/** Loads the text files of these plugins for these languages. */
export async function loadPluginWords(
  plugins: readonly string[],
  languages: readonly string[],
): Promise<PluginWords> {
  const words: PluginWords = Object.fromEntries(languages.map((language) => [language, {}]));
  // The files load side by side, so each language added costs no extra wait.
  const loads = Object.entries(textLoaders).map(async ([path, load]) => {
    const [, plugin = '', language = ''] = TEXT_PATH.exec(path) ?? [];
    const forLanguage = words[language];
    if (!plugins.includes(plugin) || forLanguage === undefined) return;
    forLanguage[plugin] = readWords(await load(), path);
  });
  await Promise.all(loads);
  return words;
}
