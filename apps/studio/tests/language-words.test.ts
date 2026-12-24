import { makeFindText } from '@rbs/app';
import type * as App from '@rbs/app';
import { expect, test, vi } from 'vitest';
import { startLanguageWords } from '../src/app/language-words';

const network = vi.hoisted(() => ({ isOffline: false }));
vi.mock('@rbs/app', async (importOriginal) => {
  const app = await importOriginal<typeof App>();
  return {
    ...app,
    loadBaseWords: (language: string) =>
      network.isOffline && language !== 'en'
        ? Promise.reject(new Error('offline'))
        : app.loadBaseWords(language),
  };
});

test('start loads English and the language in use, and no other language', async () => {
  const words = await startLanguageWords(['logic'], 'es');

  expect(makeFindText(words.english.base, {})('window.languageName')).toBe('English');
  expect(words.read('es')?.plugins.logic).toBeDefined();
  expect(words.read('de')).toBeUndefined();
});

test('another language loads when it is chosen: the base words and each plugin’s', async () => {
  const words = await startLanguageWords(['logic'], 'en');

  await words.load('de');

  const german = words.read('de');
  expect(makeFindText(german?.base ?? {}, {})('window.languageName')).toBe('Deutsch');
  expect(german?.plugins.logic).toBeDefined();
});

test('offline, the app starts in English when its language was never loaded, and loads it later', async () => {
  network.isOffline = true;
  const words = await startLanguageWords(['logic'], 'de');
  const whileOffline = words.read('de');
  network.isOffline = false;

  await words.load('de');

  expect(whileOffline).toBeUndefined();
  expect(words.read('de')?.plugins.logic).toBeDefined();
});
