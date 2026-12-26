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

const languageOf = (path: string) => path.replace(/^.*\/|\.json$/g, '');
const folderOf = (path: string) => path.replace(/[^/]+$/, '');

function listTranslations(language: string): Translation[] {
  return Object.entries(WORDS_FILES)
    .filter(([path]) => languageOf(path) === language)
    .map(([path, words]) => ({
      path,
      words,
      english: WORDS_FILES[`${folderOf(path)}en.json`] ?? {},
    }));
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

// The keys a rule finds wrong in every words file of a language, each with its file, so one test names them all.
function findWrong(language: string, findKeys: (translation: Translation) => string[]): string[] {
  return listTranslations(language).flatMap((translation) =>
    findKeys(translation).map((key) => `${translation.path} ${key}`),
  );
}

const keysOf = (words: PlainObject) => listEntries(words).map(([key]) => key);

function keysMissingIn(words: PlainObject, others: PlainObject): string[] {
  const keys = new Set(keysOf(words));
  return keysOf(others).filter((key) => !keys.has(key));
}

function changedMarks({ words, english }: Translation): string[] {
  const englishWords = new Map(listEntries(english));
  return listEntries(words)
    .filter(([key, text]) => marksOf(text).join() !== marksOf(englishWords.get(key)).join())
    .map(([key]) => key);
}

function unnamedSlots({ words, english }: Translation): string[] {
  return Object.entries(words).flatMap(([block, entry]) => {
    const englishEntry = english[block];
    if (!isPlainObject(entry) || !isPlainObject(englishEntry) || entry.label === undefined)
      return [];
    const slots = isPlainObject(entry.slots) ? entry.slots : {};
    const wanted = isPlainObject(englishEntry.slots) ? Object.keys(englishEntry.slots) : [];
    return wanted.filter((slot) => !(slot in slots)).map((slot) => `${block}.${slot}`);
  });
}

function sharedChoices({ words, english }: Translation): string[] {
  const englishWords = new Map(listEntries(english));
  const parentOf = (key: string) => key.replace(/[^.]+$/, '');
  const entries = listEntries(words);
  return entries
    .filter(([key, text]) =>
      entries.some(
        ([otherKey, otherText]) =>
          otherText === text &&
          parentOf(otherKey) === parentOf(key) &&
          englishWords.get(otherKey) !== englishWords.get(key),
      ),
    )
    .map(([key]) => key);
}

const LANGUAGES = Object.keys(listLanguageNames(false)).filter((language) => language !== 'en');

test('every words folder has a file for each language the base offers, and no other', () => {
  const folders = new Set(Object.keys(WORDS_FILES).map(folderOf));
  const wanted = [...folders].flatMap((folder) =>
    ['en', ...LANGUAGES].map((language) => `${folder}${language}.json`),
  );

  expect(Object.keys(WORDS_FILES).toSorted()).toEqual(wanted.toSorted());
});

test.each(LANGUAGES)('%s has only keys that English has', (language) => {
  expect(findWrong(language, ({ words, english }) => keysMissingIn(english, words))).toEqual([]);
});

test.each(COMPLETE_LANGUAGES)('%s has every key that English has', (language) => {
  expect(findWrong(language, ({ words, english }) => keysMissingIn(words, english))).toEqual([]);
});

test.each(LANGUAGES)('%s keeps every {mark} of the English words', (language) => {
  expect(findWrong(language, changedMarks)).toEqual([]);
});

// A translation must give a name for every slot, so a screen reader can say it.
test.each(LANGUAGES)('%s names every slot of each block it labels', (language) => {
  expect(findWrong(language, unnamedSlots)).toEqual([]);
});

test.each(LANGUAGES)('%s gives different words to different choices side by side', (language) => {
  expect(findWrong(language, sharedChoices)).toEqual([]);
});

// Japanese in kana is for children who can't read kanji yet.
test('Japanese in kana uses no kanji', () => {
  const withKanji = ({ words }: Translation) =>
    listEntries(words)
      .filter(([, text]) => /\p{Script=Han}/u.test(text))
      .map(([key]) => key);

  expect(findWrong('ja-kana', withKanji)).toEqual([]);
});
