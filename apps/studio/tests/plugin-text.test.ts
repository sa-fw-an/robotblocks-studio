import { definePlugin } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeTestPlugin, startTestBase } from './test-base';

const snail = makeTestPlugin('snail', [], definePlugin({}));

const WORDS: Record<string, string> = { 'snail.title': 'Snail', 'snail.speed.label': 'Speed' };

test('a plugin finds its own words by its short text keys (09 §9)', async () => {
  const base = await startTestBase(['snail'], [snail]);
  base.setWords((fullKey) => WORDS[fullKey] ?? fullKey);

  expect(base.kernel.apiFor('snail').text.find('speed.label')).toBe('Speed');
});

test('the words follow what the App hands over, so a new language reaches plugins (09 §9.3)', async () => {
  const base = await startTestBase(['snail'], [snail]);
  base.setWords((fullKey) => WORDS[fullKey] ?? fullKey);
  base.setWords((fullKey) => (fullKey === 'snail.title' ? 'Escargot' : fullKey));

  expect(base.kernel.apiFor('snail').text.find('title')).toBe('Escargot');
});

test('before the App hands over its words, a key stands in for its words (09 §9.2)', async () => {
  const base = await startTestBase(['snail'], [snail]);

  expect(base.kernel.apiFor('snail').text.find('title')).toBe('snail.title');
});
