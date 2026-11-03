import { expect, test } from 'vitest';
import { makeBaseStandIns, startPlugins } from '../src/index';
import { makePlugin } from './test-plugins';

const WORDS: Record<string, string> = { 'sea.title': 'Sea' };

async function startBell() {
  const base = { ...makeBaseStandIns(), findText: (fullKey: string) => WORDS[fullKey] ?? fullKey };
  const kernel = await startPlugins({
    catalog: [makePlugin('bell'), makePlugin('sea')],
    chosen: ['bell'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  return kernel.apiFor('bell');
}

test("a plugin reads another plugin's title", async () => {
  const api = await startBell();

  expect(api.text.pluginTitle('sea')).toBe('Sea');
});

test('an unknown plugin gives its own name as its title', async () => {
  const api = await startBell();

  expect(api.text.pluginTitle('moon')).toBe('moon');
});
