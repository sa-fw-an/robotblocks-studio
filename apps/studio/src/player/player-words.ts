import { BASE_ENGLISH, makeFindText, makeLanguageFiles } from '@rbs/app';
import type { FindText } from '@rbs/app';
import type { PlainObject } from '@rbs/plugin-api';

// Only English is built into the one-file page, so it stays small; every word falls back to it (09 §9.2).
const englishFiles = import.meta.glob<PlainObject>('../../../../plugins/*/text/en.json', {
  eager: true,
  import: 'default',
});

const PLUGIN_OF_FILE = /\/plugins\/([^/]+)\/text\/en\.json$/;

/** The base's and every plugin's English words, for the play-only page. */
export function makeEnglishFindText(): FindText {
  const pluginWords: Record<string, PlainObject> = {};
  for (const [path, words] of Object.entries(englishFiles)) {
    const plugin = PLUGIN_OF_FILE.exec(path)?.[1];
    if (plugin !== undefined) pluginWords[plugin] = words;
  }
  const files = makeLanguageFiles(BASE_ENGLISH, pluginWords);
  return makeFindText(files, files);
}
