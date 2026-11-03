import { expect, test } from 'vitest';
import { makeBaseStandIns, startPlugins } from '../src/index';
import type { WindowNotification } from '../src/index';
import { makePlugin } from './test-plugins';

async function startBell(shown: WindowNotification[]) {
  const base = {
    ...makeBaseStandIns(),
    findText: (fullKey: string) => `words for ${fullKey}`,
    notify: (notification: WindowNotification) => shown.push(notification),
  };
  return startPlugins({
    catalog: [makePlugin('bell')],
    chosen: ['bell'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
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
