import { loadBaseWords } from '@rbs/app';
import type { LanguageFiles } from '@rbs/app';
import type { PlainObject } from '@rbs/plugin-api';
import { loadPluginWords } from './plugin-words';

/** One language's words: the base's own, and each plugin's by plugin name. */
type WordsOfOneLanguage = { base: LanguageFiles; plugins: Record<string, PlainObject> };

/** The words loaded so far. English and the language in use load at start; another loads when it is chosen. */
export type LanguageWords = {
  english: WordsOfOneLanguage;
  // A language's words, or undefined until they have loaded.
  read(language: string): WordsOfOneLanguage | undefined;
  // Fetches a language's words once. A failed fetch is tried again next time.
  load(language: string): Promise<void>;
};

async function loadOneLanguage(
  plugins: readonly string[],
  language: string,
): Promise<WordsOfOneLanguage> {
  const [base, pluginWords] = await Promise.all([
    loadBaseWords(language),
    loadPluginWords(plugins, [language]),
  ]);
  return { base, plugins: pluginWords[language] ?? {} };
}

/** Loads English and the first language for these plugins, and gives back a way to load the others. */
export async function startLanguageWords(
  plugins: readonly string[],
  firstLanguage: string,
): Promise<LanguageWords> {
  const loaded = new Map<string, WordsOfOneLanguage>();
  const loading = new Map<string, Promise<void>>();
  function load(language: string): Promise<void> {
    const pending =
      loading.get(language) ??
      loadOneLanguage(plugins, language).then(
        (words) => {
          loaded.set(language, words);
        },
        (error: unknown) => {
          loading.delete(language);
          throw error;
        },
      );
    loading.set(language, pending);
    return pending;
  }
  // English is what every missing word falls back to, so it is always there.
  const englishLoad = loadOneLanguage(plugins, 'en');
  loading.set(
    'en',
    englishLoad.then((words) => {
      loaded.set('en', words);
    }),
  );
  // Offline, a language never used before can't load. The app then starts in English, not with an error.
  const firstLoad = load(firstLanguage).catch(() => undefined);
  const [english] = await Promise.all([englishLoad, firstLoad]);
  return { english, read: (language) => loaded.get(language), load };
}
