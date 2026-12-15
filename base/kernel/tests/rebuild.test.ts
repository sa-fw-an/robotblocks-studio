import { expect, test } from 'vitest';
import type { PluginApi, SentMessage } from '@rbs/plugin-api';
import { makePlugin, messagesDelivered, startTestPlugins } from './test-plugins';

const catalog = [
  makePlugin('sea', {
    contents: { blocks: [{ name: 'splash', palette: 'waves', shape: 'command' }] },
  }),
  makePlugin('shore', {
    contents: { blocks: [{ name: 'wash', palette: 'waves', shape: 'command' }] },
  }),
];

test('a rebuild stops the old plugins and starts the new set', async () => {
  const kernel = await startTestPlugins(catalog, ['sea']);

  const rebuilt = await kernel.rebuild(['shore']);

  expect(rebuilt.plugins.map(({ info }) => info.name)).toEqual(['shore']);
  expect([...rebuilt.registry.blocks.keys()]).toEqual(['shore.wash']);
  expect(() => kernel.apiFor('sea')).toThrow('sea is not on');
});

test('a rebuild leaves the old registry whole, so the window can draw from it until the swap', async () => {
  const kernel = await startTestPlugins(catalog, ['sea']);

  await kernel.rebuild(['shore']);

  expect([...kernel.registry.blocks.keys()]).toEqual(['sea.splash']);
});

test('stopping the plugins removes everything they added', async () => {
  const kernel = await startTestPlugins(catalog, ['sea']);

  kernel.stopPlugins();

  expect([...kernel.registry.blocks.keys()]).toEqual([]);
});

test("the base's listeners still hear messages after a rebuild", async () => {
  const kernel = await startTestPlugins(catalog, ['sea']);
  const heard: SentMessage[] = [];
  kernel.messages.on('app.hello', (message) => heard.push(message));

  const rebuilt = await kernel.rebuild(['sea', 'shore']);
  rebuilt.messages.send('app.hello', null);
  await messagesDelivered();

  expect(heard).toHaveLength(1);
});

test("a plugin's listeners go with it in a rebuild", async () => {
  let heardCount = 0;
  const listener = {
    start(api: PluginApi) {
      api.messages.on('app.hello', () => {
        heardCount += 1;
      });
    },
  };
  const kernel = await startTestPlugins([makePlugin('ear', { contents: listener })], ['ear']);

  const rebuilt = await kernel.rebuild([]);
  rebuilt.messages.send('app.hello', null);
  await messagesDelivered();

  expect(heardCount).toBe(0);
});
