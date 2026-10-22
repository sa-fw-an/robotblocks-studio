import { makeFindText } from '@rbs/app';
import { expect, test } from 'vitest';
import { startLanguageWords } from '../src/app/language-words';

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
