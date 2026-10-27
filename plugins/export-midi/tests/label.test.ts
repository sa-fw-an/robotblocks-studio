import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import packageInfo from '../package.json' with { type: 'json' };
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

test('the plugin name matches its package name', () => {
  expect(packageInfo.name).toBe(`@rbs/plugin-${info.name}`);
});

test('the plugin is built for the current Plugin API', () => {
  expect(info.api).toBe(PLUGIN_API_VERSION);
});

test('the title and description have English words', () => {
  expect(info.title).toBe(`${info.name}.title`);
  expect(info.description).toBe(`${info.name}.description`);
  expect(english.title).not.toBe('');
  expect(english.description).not.toBe('');
});
