import { listLanguageNames } from '@rbs/app';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainObject } from '@rbs/plugin-api';
import { expect, test } from 'vitest';

// Every words file: each plugin's, the base's and the preset cards'.
const WORDS_FILES = import.meta.glob<PlainObject>(
  [
    '../../../plugins/*/text/*.json',
    '../../../base/app/text/*.json',
    '!../../../base/app/text/languages.json',
    '../src/presets/text/*.json',
  ],
  { eager: true, import: 'default' },
);

// A mark for a value, like `{name}`, or for another text key's words, like `{window.play}`.
const MARK = /\{[\w.-]+\}/g;
// Spanish and Arabic must have every key. Another language may lack a new key for a while: it falls back to English.
const COMPLETE_LANGUAGES = ['es', 'ar'];

type Translation = { path: string; words: PlainObject; english: PlainObject };

function listTranslations(): Translation[] {
  return Object.entries(WORDS_FILES)
    .filter(([path]) => !path.endsWith('/en.json'))
    .map(([path, words]) => {
      const english = WORDS_FILES[path.replace(/[^/]+\.json$/, 'en.json')] ?? {};
      return { path, words, english };
    });
}

// Each words entry as its full key and its words, like `repeat.slots.times` → `veces`.
function listEntries(words: PlainObject, prefix = ''): [string, string][] {
  return Object.entries(words).flatMap(([key, value]): [string, string][] => {
    if (typeof value === 'string') return [[`${prefix}${key}`, value]];
    return isPlainObject(value) ? listEntries(value, `${prefix}${key}.`) : [];
  });
}

function marksOf(words: string | undefined): string[] {
  return [...(words ?? '').matchAll(MARK)].map((found) => found[0]).toSorted();
}

const translations = listTranslations();
const completeTranslations = translations.filter((translation) =>
  COMPLETE_LANGUAGES.some((language) => translation.path.endsWith(`/${language}.json`)),
);

test.each(translations)('$path has only keys that English has', (translation) => {
  const englishKeys = new Set(listEntries(translation.english).map(([key]) => key));
  const extraKeys = listEntries(translation.words)
    .map(([key]) => key)
    .filter((key) => !englishKeys.has(key));

  expect(extraKeys).toEqual([]);
});

test('Spanish and Arabic are checked for every key, in each words folder', () => {
  expect(completeTranslations).toHaveLength(
    2 * (Object.keys(WORDS_FILES).length - translations.length),
  );
});

test.each(completeTranslations)('$path has every key that English has', (translation) => {
  const keys = new Set(listEntries(translation.words).map(([key]) => key));
  const missingKeys = listEntries(translation.english)
    .map(([key]) => key)
    .filter((key) => !keys.has(key));

  expect(missingKeys).toEqual([]);
});

test.each(translations)('$path keeps every {mark} of the English words', (translation) => {
  const english = new Map(listEntries(translation.english));
  const changed = listEntries(translation.words)
    .filter(([key, words]) => marksOf(words).join() !== marksOf(english.get(key)).join())
    .map(([key]) => key);

  expect(changed).toEqual([]);
});

// A translation must give a name for every slot, so a screen reader can say it.
test.each(translations)('$path names every slot of each block it labels', (translation) => {
  const unnamed: string[] = [];
  for (const [block, entry] of Object.entries(translation.words)) {
    const englishEntry = translation.english[block];
    if (!isPlainObject(entry) || !isPlainObject(englishEntry) || entry.label === undefined)
      continue;
    const slots = isPlainObject(entry.slots) ? entry.slots : {};
    const wanted = isPlainObject(englishEntry.slots) ? Object.keys(englishEntry.slots) : [];
    unnamed.push(...wanted.filter((slot) => !(slot in slots)).map((slot) => `${block}.${slot}`));
  }

  expect(unnamed).toEqual([]);
});

test.each(translations)(
  '$path gives different words to different choices side by side',
  (translation) => {
    const english = new Map(listEntries(translation.english));
    const parentOf = (key: string) => key.replace(/[^.]+$/, '');
    const entries = listEntries(translation.words);
    const shared = entries
      .filter(([key, words]) =>
        entries.some(
          ([otherKey, otherWords]) =>
            otherWords === words &&
            parentOf(otherKey) === parentOf(key) &&
            english.get(otherKey) !== english.get(key),
        ),
      )
      .map(([key]) => key);

    expect(shared).toEqual([]);
  },
);

// Japanese in kana is for children who can't read kanji yet.
test.each(translations.filter((translation) => translation.path.endsWith('/ja-kana.json')))(
  '$path uses no kanji',
  (translation) => {
    const withKanji = listEntries(translation.words)
      .filter(([, words]) => /\p{Script=Han}/u.test(words))
      .map(([key]) => key);

    expect(withKanji).toEqual([]);
  },
);

test('every plugin carries a words file for each language the base offers', () => {
  const englishFiles = Object.keys(WORDS_FILES).filter((path) => path.endsWith('/en.json'));
  const missing = englishFiles.flatMap((path) =>
    Object.keys(listLanguageNames(false))
      .map((language) => path.replace(/en\.json$/, `${language}.json`))
      .filter((languagePath) => !(languagePath in WORDS_FILES)),
  );

  expect(missing).toEqual([]);
});
