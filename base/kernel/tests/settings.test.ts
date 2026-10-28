import type { PlainValue, SettingDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeBaseStandIns, startPlugins } from '../src/index';
import { makePlugin } from './test-plugins';

const SEEN: SettingDefinition = {
  name: 'seen',
  label: 'bell.seen',
  scope: 'user',
  type: 'yes-no',
  default: false,
};
const LOUDNESS: SettingDefinition = { ...SEEN, name: 'loudness', scope: 'project' };

async function startBell(changed: string[]) {
  const base = {
    ...makeBaseStandIns(),
    changeUserSetting: (fullName: string, value: PlainValue) => {
      changed.push(`${fullName} = ${JSON.stringify(value)}`);
    },
  };
  const kernel = await startPlugins({
    catalog: [makePlugin('bell')],
    chosen: ['bell'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  return kernel.apiFor('bell');
}

test('a plugin changes its own user setting by its full name', async () => {
  const changed: string[] = [];
  const api = await startBell(changed);

  api.settings.change(SEEN, true);

  expect(changed).toEqual(['bell.seen = true']);
});

test('a plugin cannot change a project setting, which only an edit step changes', async () => {
  const changed: string[] = [];
  const api = await startBell(changed);

  expect(() => {
    api.settings.change(LOUDNESS, true);
  }).toThrow('bell.loudness is a project setting');
  expect(changed).toEqual([]);
});
