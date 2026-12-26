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

const listAll = (valueOf: (plugin: (typeof plugins)[number]) => unknown) =>
  plugins.map((plugin) => [plugin.folder, valueOf(plugin)]);

test('each plugin name matches its package name', () => {
  expect(listAll(({ packageInfo }) => packageInfo?.name)).toEqual(
    listAll(({ info }) => `@rbs/plugin-${info.name}`),
  );
});

test('each plugin is built for the current Plugin API', () => {
  expect(listAll(({ info }) => info.api)).toEqual(listAll(() => PLUGIN_API_VERSION));
});

test('each title and description has English words', () => {
  expect(listAll(({ info }) => [info.title, info.description])).toEqual(
    listAll(({ info }) => [`${info.name}.title`, `${info.name}.description`]),
  );
  const oneOrMore: unknown = expect.stringMatching(/./);
  expect(listAll(({ english }) => [english?.title, english?.description])).toEqual(
    listAll(() => [oneOrMore, oneOrMore]),
  );
});
