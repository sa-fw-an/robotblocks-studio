import { expect, test } from 'vitest';
import type { FileOpener } from '@rbs/plugin-api';
import { listFileOpeners, listReplaceKeepers } from '../src/index';
import { makePlugin, startTestPlugins } from './test-plugins';

function makeOpener(extension: string): FileOpener {
  return { extensions: [extension], open: () => Promise.resolve({ kind: 'handled' }) };
}

test('file openers are listed in load order, with the plugin that added each', async () => {
  const catalog = [makePlugin('sea'), makePlugin('reef', { needs: ['sea'] })];
  const kernel = await startTestPlugins(catalog, ['reef']);
  const wave = makeOpener('.wave');
  const coral = makeOpener('.coral');

  kernel.apiFor('reef').files.addOpener(coral);
  kernel.apiFor('sea').files.addOpener(wave);

  expect(listFileOpeners(kernel.registry)).toEqual([
    { plugin: 'sea', opener: wave },
    { plugin: 'reef', opener: coral },
  ]);
});

test('the functions addOpener and beforeReplace give back take away what they added', async () => {
  const kernel = await startTestPlugins([makePlugin('sea')], ['sea']);
  const { files } = kernel.apiFor('sea');

  const removeOpener = files.addOpener(makeOpener('.wave'));
  const removeKeeper = files.beforeReplace(() => Promise.resolve());
  removeOpener();
  removeKeeper();

  expect(listFileOpeners(kernel.registry)).toEqual([]);
  expect(listReplaceKeepers(kernel.registry)).toEqual([]);
});

test('a rebuild stops the old plugins, so their file openers go even while the old registry stays', async () => {
  const kernel = await startTestPlugins([makePlugin('sea')], ['sea']);
  kernel.apiFor('sea').files.addOpener(makeOpener('.wave'));

  await kernel.rebuild([]);

  expect(listFileOpeners(kernel.registry)).toEqual([]);
});

test('replace keepers are listed in load order, and go when their plugin stops', async () => {
  const catalog = [makePlugin('sea'), makePlugin('reef', { needs: ['sea'] })];
  const kernel = await startTestPlugins(catalog, ['reef']);
  const keepReef = () => Promise.resolve();
  const keepSea = () => Promise.resolve();
  kernel.apiFor('reef').files.beforeReplace(keepReef);
  kernel.apiFor('sea').files.beforeReplace(keepSea);

  expect(listReplaceKeepers(kernel.registry)).toEqual([keepSea, keepReef]);
  await kernel.rebuild([]);
  expect(listReplaceKeepers(kernel.registry)).toEqual([]);
});
