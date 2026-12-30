import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

const WORDS: Record<string, string> = { 'sea.title': 'Sea', 'sea.wave.help': 'Rolls in.' };

async function startBell() {
  const base = { ...makeBaseStandIns(), findText: (fullKey: string) => WORDS[fullKey] ?? fullKey };
  const kernel = await startWithBase([makePlugin('bell'), makePlugin('sea')], ['bell'], base);
  return kernel.apiFor('bell');
}

test("a plugin reads another plugin's title", async () => {
  const api = await startBell();

  expect(api.text.pluginTitle('sea')).toBe('Sea');
});

test("a plugin reads another plugin's words, and nothing for a key without words", async () => {
  const api = await startBell();

  expect(api.text.findOf('sea', 'wave.help')).toBe('Rolls in.');
  expect(api.text.findOf('sea', 'wave.searchWords')).toBeUndefined();
});

test('an unknown plugin gives its own name as its title', async () => {
  const api = await startBell();

  expect(api.text.pluginTitle('moon')).toBe('moon');
});
