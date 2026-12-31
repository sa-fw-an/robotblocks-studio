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

test('values go into the words at their marks, plain data as its data, and other marks stay', () => {
  expect(fillWords('{seed} Seed {gone}', { seed: 42 })).toBe('42 Seed {gone}');
  expect(fillWords('got {value}', { value: [1, 2] })).toBe('got [1,2]');
});
