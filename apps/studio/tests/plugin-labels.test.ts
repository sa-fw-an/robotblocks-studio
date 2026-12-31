import { PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PlainObject, PluginInfo } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { startTestBase } from './test-base';

const LABELS = import.meta.glob<PluginInfo>('../../../plugins/*/plugin.ts', {
  eager: true,
  import: 'default',
});
const PACKAGES = import.meta.glob<PlainObject>('../../../plugins/*/package.json', {
  eager: true,
  import: 'default',
});
const WORDS = import.meta.glob<PlainObject>('../../../plugins/*/text/{en,es,ar}.json', {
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
    english: WORDS[`${folder}/text/en.json`],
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

test('each privacy text is in its own plugin, in English, Spanish and Arabic', async () => {
  const { kernel } = await startTestBase(plugins.map(({ info }) => info.name));
  const keys = [...kernel.registry.privacy.keys()];
  const oneOrMore: unknown = expect.stringMatching(/./);

  expect(keys).toEqual(expect.arrayContaining(['ai', 'planet', 'rooms']));
  for (const language of ['en', 'es', 'ar']) {
    const texts = keys.map((name) => {
      const words = WORDS[`../../../plugins/${name}/text/${language}.json`];
      const [owner, shortKey = ''] = kernel.registry.privacy.get(name)?.split('.') ?? [];
      return [owner, words?.[shortKey]];
    });
    expect(texts, language).toEqual(keys.map((name) => [name, oneOrMore]));
  }
});
