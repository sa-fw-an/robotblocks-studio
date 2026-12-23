import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PlainObject, PluginInfo } from '@rbs/plugin-api';
import { expect, test } from 'vitest';

const LABELS = import.meta.glob<PluginInfo>('../../../plugins/*/plugin.ts', {
  eager: true,
  import: 'default',
});
const PACKAGES = import.meta.glob<PlainObject>('../../../plugins/*/package.json', {
  eager: true,
  import: 'default',
});
const ENGLISH = import.meta.glob<PlainObject>('../../../plugins/*/text/en.json', {
  eager: true,
  import: 'default',
});

// Named by its folder, so a wrong name in `plugin.ts` still shows which plugin to fix.
const plugins = Object.entries(LABELS).map(([path, info]) => {
  const folder = path.replace('/plugin.ts', '');
  return {
    folder: folder.replace('../../../', ''),
    info,
    packageInfo: PACKAGES[`${folder}/package.json`],
    english: ENGLISH[`${folder}/text/en.json`],
  };
});

test.each(plugins)('$folder: the plugin name matches its package name', (plugin) => {
  expect(plugin.packageInfo?.name).toBe(`@rbs/plugin-${plugin.info.name}`);
});

test.each(plugins)('$folder: the plugin is built for the current Plugin API', (plugin) => {
  expect(plugin.info.api).toBe(PLUGIN_API_VERSION);
});

test.each(plugins)('$folder: the title and description have English words', (plugin) => {
  const { info, english } = plugin;

  expect(info.title).toBe(`${info.name}.title`);
  expect(info.description).toBe(`${info.name}.description`);
  expect(english?.title).toMatch(/./);
  expect(english?.description).toMatch(/./);
});
