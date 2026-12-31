import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test("announce says the plugin's own words, with their values filled in, as loud as asked", async () => {
  const heard: string[] = [];
  const base = {
    ...makeBaseStandIns(),
    findText: (fullKey: string) => `{name}: words for ${fullKey}`,
    announce: (words: string, loudness?: string) => heard.push(`${loudness ?? 'polite'}: ${words}`),
  };
  const kernel = await startWithBase([makePlugin('bell')], ['bell'], base);

  kernel.apiFor('bell').announce('rang', undefined, { name: 'Ben' });
  kernel.apiFor('bell').announce('broke', 'assertive', { name: 'Ana' });

  expect(heard).toEqual([
    'polite: Ben: words for bell.rang',
    'assertive: Ana: words for bell.broke',
  ]);
});
