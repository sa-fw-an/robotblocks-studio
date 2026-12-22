import { ENGINE_FAILURE_CODES } from '@rbs/engine';
import { expect, test } from 'vitest';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import type { LanguageFiles } from '../src/index';
import { chooseLanguageFiles, listLanguageNames, loadBaseWords } from '../src/window/languages';

const ENGLISH = makeLanguageFiles(BASE_ENGLISH, { sea: { swim: { label: 'swim far' } } });
const OFFERED = Object.keys(listLanguageNames(false));

async function wordsOf(language: string, key: string): Promise<string> {
  const pluginWords = { sea: { swim: { label: 'nadar' } } };
  const files = chooseLanguageFiles(language, ENGLISH, await loadBaseWords(language), pluginWords);
  return makeFindText(files, ENGLISH)(key);
}

// Every offered language's own words, fetched as the app fetches them.
async function loadEveryLanguage(): Promise<[string, LanguageFiles][]> {
  return Promise.all(
    OFFERED.map(async (code): Promise<[string, LanguageFiles]> => [
      code,
      await loadBaseWords(code),
    ]),
  );
}

test("the menu's list names each language as its own words file does", async () => {
  const names = listLanguageNames(false);

  for (const [code, files] of await loadEveryLanguage()) {
    expect(names[code], code).toBe(makeFindText(files, {})('window.languageName'));
  }
  expect(names).toMatchObject({ en: 'English', es: 'Español', ar: 'العربية', ja: '日本語' });
});

test('British English, Japanese in kana and Aymara are offered', async () => {
  expect(listLanguageNames(false)).toMatchObject({
    'en-GB': 'English (UK)',
    'ja-kana': 'にほんご',
    ay: 'Aymar aru',
  });
  expect(await wordsOf('en-GB', 'editor.trash')).toBe('Bin');
});

test('Arabic, Hebrew and Urdu are the right-to-left languages', async () => {
  const everyLanguage = await loadEveryLanguage();
  const directionOf = (files: LanguageFiles) => makeFindText(files, {})('window.direction');
  const rightToLeft = everyLanguage.filter(([, files]) => directionOf(files) === 'rtl');
  const withoutDirection = everyLanguage.filter(
    ([, files]) => !['ltr', 'rtl'].includes(directionOf(files)),
  );

  expect(rightToLeft.map(([code]) => code)).toEqual(['ar', 'he', 'ur']);
  expect(withoutDirection).toEqual([]);
});

test('English and the test languages need no fetch: their words are in the code', async () => {
  expect(await loadBaseWords('en')).toBe(BASE_ENGLISH);
  expect(await loadBaseWords('en-x-rtl')).toBe(BASE_ENGLISH);
});

test('the test languages are offered only when asked for', () => {
  const names = listLanguageNames(true);

  expect(Object.keys(names).slice(0, 3)).toEqual(['en', 'es', 'ar']);
  expect(Object.keys(names).slice(-2)).toEqual(['en-x-reversed', 'en-x-rtl']);
  expect(Object.keys(listLanguageNames(false))).not.toContain('en-x-rtl');
  expect(names['en-x-rtl']).toBe('English, right to left (test)');
});

test('a real language joins its base file with the plugins’ files', async () => {
  expect(await wordsOf('es', 'window.languageName')).toBe('Español');
  expect(await wordsOf('es', 'sea.swim.label')).toBe('nadar');
});

test('the reversed test language turns round the word order of every file', async () => {
  expect(await wordsOf('en-x-reversed', 'sea.swim.label')).toBe('far swim');
  expect(await wordsOf('en-x-reversed', 'window.about.version')).toBe('{version} Version');
});

test('the right-to-left test language keeps the English words and lays them out right to left', async () => {
  expect(await wordsOf('en-x-rtl', 'sea.swim.label')).toBe('swim far');
  expect(await wordsOf('en-x-rtl', 'window.direction')).toBe('rtl');
});

test('every error code the engine can raise has words in English, Spanish and Arabic', async () => {
  for (const language of ['en', 'es', 'ar']) {
    const findText = makeFindText(await loadBaseWords(language), {});
    const missing = ENGINE_FAILURE_CODES.filter(
      (code) => findText(`editor.errors.${code}`) === `editor.errors.${code}`,
    );

    expect(missing, language).toEqual([]);
  }
});
