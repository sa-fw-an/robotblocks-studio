import { expect, test } from 'vitest';
import { makeBaseStandIns, startPlugins } from '../src/index';
import { makePlugin } from './test-plugins';

test("announce says the words for the plugin's own text key, as loud as asked", async () => {
  const heard: string[] = [];
  const base = {
    ...makeBaseStandIns(),
    findText: (fullKey: string) => `words for ${fullKey}`,
    announce: (words: string, loudness?: string) => heard.push(`${loudness ?? 'polite'}: ${words}`),
  };
  const kernel = await startPlugins({
    catalog: [makePlugin('bell')],
    chosen: ['bell'],
    base,
    reportError: (error) => {
      throw error;
    },
  });

  kernel.apiFor('bell').announce('rang');
  kernel.apiFor('bell').announce('broke', 'assertive');

  expect(heard).toEqual(['polite: words for bell.rang', 'assertive: words for bell.broke']);
});
