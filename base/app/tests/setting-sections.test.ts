// @vitest-environment happy-dom
import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { SettingDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listSettingSections } from '../src/window/setting-sections';

const TITLES: Record<string, string> = { 'zebra.title': 'Zebra', 'apple.title': 'Apple' };

function pluginOn(name: string) {
  const info = {
    name,
    version: 1,
    api: PLUGIN_API_VERSION,
    title: `${name}.title`,
    description: '',
    needs: [],
  };
  return { info, contents: {} };
}

function oneSetting(fullName: string): [string, SettingDefinition] {
  return [
    fullName,
    { name: 'size', label: `${fullName}.label`, scope: 'user', type: 'number', default: 1 },
  ];
}

test('plugin sections go A to Z by title after the App sections, whatever the load order', () => {
  const pluginSettings = new Map([oneSetting('zebra.size'), oneSetting('apple.size')]);

  const sections = listSettingSections(
    new Map(),
    pluginSettings,
    [pluginOn('zebra'), pluginOn('apple')],
    (key) => TITLES[key] ?? key,
  );

  expect(sections.map((section) => section.name)).toEqual([
    'general',
    'look',
    'online',
    'plugins',
    'apple',
    'zebra',
  ]);
});
