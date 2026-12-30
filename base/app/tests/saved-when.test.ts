// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest';
import { sayWhenSaved } from '../src/start/saved-when';
import { makeFindText } from '../src/find-text';
import english from '../text/en.json' with { type: 'json' };
import kana from '../text/ja-kana.json' with { type: 'json' };

const SAVED = '2026-01-01T00:00:00.000Z';
const HOUR = 60;
const DAY = 24 * HOUR;
const KANJI = /\p{Script=Han}/u;

afterEach(() => {
  document.documentElement.lang = '';
});

function say(language: string, minutesAgo: number): string {
  document.documentElement.lang = language;
  const words = language === 'en' ? english : kana;
  return sayWhenSaved(SAVED, makeFindText({}, words), Date.parse(SAVED) + minutesAgo * 60_000);
}

test('Home says when a project was saved', () => {
  expect(say('en', 5)).toBe('Saved 5 minutes ago');
  expect(say('en', DAY)).toBe('Saved yesterday');
});

test('in kana it says so without a kanji', () => {
  const ages = [1, 3 * HOUR, DAY, 2 * DAY, 60 * DAY, 800 * DAY];

  const words = ages.map((age) => say('ja-kana', age));

  expect(words[1]).toContain('3じかん まえ');
  expect(words.filter((each) => KANJI.test(each))).toEqual([]);
});
