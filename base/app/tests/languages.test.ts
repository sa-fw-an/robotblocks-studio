import { expect, test } from 'vitest';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { BASE_LANGUAGES, chooseLanguageFiles, listLanguageNames } from '../src/window/languages';

const ENGLISH = makeLanguageFiles(BASE_ENGLISH, { sea: { swim: { label: 'swim far' } } });

function wordsOf(language: string, key: string): string {
  const files = chooseLanguageFiles(language, ENGLISH, { sea: { swim: { label: 'nadar' } } });
  return makeFindText(files, ENGLISH)(key);
}

test('each base language file gives the language its own name', () => {
  const names = listLanguageNames(false);

  expect(names).toMatchObject({ en: 'English', es: 'Español', ar: 'العربية', ja: '日本語' });
  expect(names).toMatchObject({ he: 'עברית', ur: 'اردو', 'zh-CN': '简体中文' });
});

test('Arabic, Hebrew and Urdu are the right-to-left languages', () => {
  const rightToLeft = Object.entries(BASE_LANGUAGES)
    .filter(([, files]) => makeFindText(files, {})('window.direction') === 'rtl')
    .map(([code]) => code);
  const withoutDirection = Object.entries(BASE_LANGUAGES)
    .filter(([, files]) => !['ltr', 'rtl'].includes(makeFindText(files, {})('window.direction')))
    .map(([code]) => code);

  expect(rightToLeft).toEqual(['ar', 'he', 'ur']);
  expect(withoutDirection).toEqual([]);
});

test('the test languages are offered only when asked for', () => {
  const names = listLanguageNames(true);

  expect(Object.keys(names).slice(0, 3)).toEqual(['en', 'es', 'ar']);
  expect(Object.keys(names).slice(-2)).toEqual(['en-x-reversed', 'en-x-rtl']);
  expect(Object.keys(listLanguageNames(false))).not.toContain('en-x-rtl');
  expect(names['en-x-rtl']).toBe('English, right to left (test)');
});

test('a real language joins its base file with the plugins’ files', () => {
  expect(wordsOf('es', 'window.languageName')).toBe('Español');
  expect(wordsOf('es', 'sea.swim.label')).toBe('nadar');
});

test('the reversed test language turns round the word order of every file', () => {
  expect(wordsOf('en-x-reversed', 'sea.swim.label')).toBe('far swim');
  expect(wordsOf('en-x-reversed', 'window.seed')).toBe('{seed} Seed');
});

test('the right-to-left test language keeps the English words and lays them out right to left', () => {
  expect(wordsOf('en-x-rtl', 'sea.swim.label')).toBe('swim far');
  expect(wordsOf('en-x-rtl', 'window.direction')).toBe('rtl');
});
