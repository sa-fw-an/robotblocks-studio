import { expect, test } from 'vitest';
import { makeFindText } from '../src/index';
import { BASE_ENGLISH, fillWords, makeLanguageFiles } from '../src/window/language-files';

test('base words and plugin words are found through one set of language files', () => {
  const files = makeLanguageFiles(BASE_ENGLISH, { sea: { title: 'Sea' } });
  const findText = makeFindText(files, files);

  expect(findText('window.play')).toBe('Play');
  expect(findText('sea.title')).toBe('Sea');
});

test('a plugin named like a base text topic is refused', () => {
  expect(() => makeLanguageFiles(BASE_ENGLISH, { window: { title: 'Oops' } })).toThrow('window');
});

test('values go into the words at their marks, in whatever order the language puts them', () => {
  expect(fillWords('Seed {seed}', { seed: 42 })).toBe('Seed 42');
  expect(fillWords('{seed} Seed', { seed: 42 })).toBe('42 Seed');
});

test('a mark with no value stays as it is', () => {
  expect(fillWords('Seed {seed}', {})).toBe('Seed {seed}');
});

test('a value that is plain data, like an error detail, is written as its data', () => {
  expect(fillWords('got {value}', { value: [1, 2] })).toBe('got [1,2]');
});

test('the base names its language and its direction', () => {
  const findText = makeFindText(BASE_ENGLISH, BASE_ENGLISH);

  expect(findText('window.languageName')).toBe('English');
  expect(findText('window.direction')).toBe('ltr');
});
