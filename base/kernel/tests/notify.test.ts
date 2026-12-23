import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import type { WindowNotification } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

async function startBell(shown: WindowNotification[]) {
  const base = {
    ...makeBaseStandIns(),
    findText: (fullKey: string) => `words for ${fullKey}`,
    notify: (notification: WindowNotification) => shown.push(notification),
  };
  return startWithBase([makePlugin('bell')], ['bell'], base);
}

test("notify shows the words for the plugin's own text key, as info when no kind is given", async () => {
  const shown: WindowNotification[] = [];
  const kernel = await startBell(shown);

  kernel.apiFor('bell').notify('rang');

  expect(shown).toEqual([{ kind: 'info', words: 'words for bell.rang', action: undefined }]);
});

test("a notification's action button gets its words from the plugin's own text key too", async () => {
  const shown: WindowNotification[] = [];
  const kernel = await startBell(shown);
  const pressed: string[] = [];

  kernel.apiFor('bell').notify('broke', {
    kind: 'warning',
    action: { label: 'fix', act: () => pressed.push('fix') },
  });
  shown[0]?.action?.act();

  expect(shown[0]?.kind).toBe('warning');
  expect(shown[0]?.action?.words).toBe('words for bell.fix');
  expect(pressed).toEqual(['fix']);
});

test('notify puts its values into the words, and leaves a name with no value as it is', async () => {
  const shown: WindowNotification[] = [];
  const base = {
    ...makeBaseStandIns(),
    findText: () => '{who} rang {what}',
    notify: (notification: WindowNotification) => shown.push(notification),
  };
  const kernel = await startWithBase([makePlugin('bell')], ['bell'], base);

  kernel.apiFor('bell').notify('rang', { values: { who: 'Ana' } });

  expect(shown[0]?.words).toBe('Ana rang {what}');
});
