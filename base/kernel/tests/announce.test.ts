import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test("announce says the words for the plugin's own text key, as loud as asked", async () => {
  const heard: string[] = [];
  const base = {
    ...makeBaseStandIns(),
    findText: (fullKey: string) => `words for ${fullKey}`,
    announce: (words: string, loudness?: string) => heard.push(`${loudness ?? 'polite'}: ${words}`),
  };
  const kernel = await startWithBase([makePlugin('bell')], ['bell'], base);

  kernel.apiFor('bell').announce('rang');
  kernel.apiFor('bell').announce('broke', 'assertive');

  expect(heard).toEqual(['polite: words for bell.rang', 'assertive: words for bell.broke']);
});

test('announce fills the values into its words', async () => {
  const heard: string[] = [];
  const base = {
    ...makeBaseStandIns(),
    findText: () => '{name} is here',
    announce: (words: string) => heard.push(words),
  };
  const kernel = await startWithBase([makePlugin('bell')], ['bell'], base);

  kernel.apiFor('bell').announce('came', 'polite', { name: 'Ben' });

  expect(heard).toEqual(['Ben is here']);
});
