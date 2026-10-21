import type { PluginInfo } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import { makePlugin, startTestPlugins } from './test-plugins';

function makeStartRecorder(started: string[]) {
  return (name: string, info: Partial<PluginInfo> = {}) =>
    makePlugin(name, {
      ...info,
      contents: {
        start() {
          started.push(name);
        },
      },
    });
}

test("a plugin's needs are added and start before it", async () => {
  const started: string[] = [];
  const makeRecorded = makeStartRecorder(started);
  const catalog = [makeRecorded('mixer', { needs: ['sound'] }), makeRecorded('sound')];

  await startTestPlugins(catalog, ['mixer']);

  expect(started).toEqual(['sound', 'mixer']);
});

test('the kernel lists the plugins that are on, in load order, with their contents', async () => {
  const blocks = [{ name: 'say', palette: 'speech', shape: 'command' as const }];
  const catalog = [
    makePlugin('mixer', { needs: ['sound'] }),
    makePlugin('sound'),
    makePlugin('art'),
  ];
  catalog.push(makePlugin('speech', { contents: { blocks } }));

  const kernel = await startTestPlugins(catalog, ['mixer', 'speech']);

  expect(kernel.plugins.map((plugin) => plugin.info.name)).toEqual(['sound', 'mixer', 'speech']);
  expect(kernel.plugins[2]?.contents.blocks).toBe(blocks);
});

test('plugins with no needs between them start in name order', async () => {
  const started: string[] = [];
  const makeRecorded = makeStartRecorder(started);
  const catalog = [makeRecorded('stage'), makeRecorded('logic'), makeRecorded('clock')];

  await startTestPlugins(catalog, ['stage', 'logic', 'clock']);

  expect(started).toEqual(['clock', 'logic', 'stage']);
});

test('an optional need that is on starts first', async () => {
  const started: string[] = [];
  const makeRecorded = makeStartRecorder(started);
  const catalog = [makeRecorded('art', { optionalNeeds: ['zoo'] }), makeRecorded('zoo')];

  await startTestPlugins(catalog, ['art', 'zoo']);

  expect(started).toEqual(['zoo', 'art']);
});

test('an optional need is never added by itself', async () => {
  const catalog = [makePlugin('art', { optionalNeeds: ['zoo'] }), makePlugin('zoo')];

  const kernel = await startTestPlugins(catalog, ['art']);

  expect(() => kernel.apiFor('zoo')).toThrow('zoo is not on');
});

test('Loader handles: missing plugin. A need not in the catalog turns off what needs it', async () => {
  const catalog = [
    makePlugin('mixer', { needs: ['sound'] }),
    makePlugin('looper', { needs: ['mixer'] }),
  ];

  const kernel = await startTestPlugins(catalog, ['looper']);

  expect(kernel.turnedOff).toEqual([
    { plugin: 'mixer', reason: 'missingNeed', need: 'sound' },
    { plugin: 'looper', reason: 'needOff', need: 'mixer' },
  ]);
});

test('a chosen plugin that is not in the catalog is reported', async () => {
  const kernel = await startTestPlugins([], ['ghost']);

  expect(kernel.turnedOff).toEqual([{ plugin: 'ghost', reason: 'notInCatalog' }]);
});

test('Loader handles: loop in needs. No plugin in the loop loads, and the loop is shown', async () => {
  const catalog = [
    makePlugin('first', { needs: ['second'] }),
    makePlugin('second', { needs: ['first'] }),
    makePlugin('third', { needs: ['first'] }),
  ];

  const kernel = await startTestPlugins(catalog, ['third']);

  expect(kernel.turnedOff).toEqual([
    { plugin: 'first', reason: 'loop', loop: ['first', 'second', 'first'] },
    { plugin: 'second', reason: 'loop', loop: ['first', 'second', 'first'] },
    { plugin: 'third', reason: 'needOff', need: 'first' },
  ]);
});

test('Loader handles: wrong API version. The plugin is off and both versions are named', async () => {
  const kernel = await startTestPlugins([makePlugin('old', { api: 0 })], ['old']);

  expect(kernel.turnedOff).toEqual([
    { plugin: 'old', reason: 'wrongApi', builtFor: 0, supported: 1 },
  ]);
});

test('problems are found before any code downloads', async () => {
  const mixer = makePlugin('mixer', { needs: ['sound'] });
  const load = vi.spyOn(mixer, 'load');

  await startTestPlugins([mixer], ['mixer']);

  expect(load).not.toHaveBeenCalled();
});

test('two plugins with the same name is a bug and throws', async () => {
  await expect(startTestPlugins([makePlugin('logic'), makePlugin('logic')], [])).rejects.toThrow(
    'Two plugins are called "logic"',
  );
});
