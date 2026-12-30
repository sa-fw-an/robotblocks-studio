import { definePlugin } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { makePlugin, messagesDelivered, startTestPlugins } from './test-plugins';

afterEach(() => {
  vi.useRealTimers();
});

const crashingStart = {
  start() {
    throw new Error('broken on purpose');
  },
};

test('a plugin that crashes at start is off with the plugins that need it', async () => {
  const catalog = [
    makePlugin('sound', { contents: crashingStart }),
    makePlugin('mixer', { needs: ['sound'] }),
    makePlugin('logic'),
  ];

  const kernel = await startTestPlugins(catalog, ['mixer', 'logic']);

  expect(kernel.turnedOff.map(({ plugin, reason }) => ({ plugin, reason }))).toEqual([
    { plugin: 'sound', reason: 'crashed' },
    { plugin: 'mixer', reason: 'needOff' },
  ]);
  expect(kernel.plugins.map(({ info }) => info.name)).toEqual(['logic']);
});

test('a plugin that only optionally needs a crashed plugin keeps running without it', async () => {
  const catalog = [
    makePlugin('stage', {
      contents: {
        start(api) {
          api.services.provide('stage', {});
          throw new Error('broken on purpose');
        },
      },
    }),
    makePlugin('paint', { optionalNeeds: ['stage'] }),
  ];

  const kernel = await startTestPlugins(catalog, ['paint', 'stage']);

  expect(kernel.apiFor('paint').services.find('stage')).toBeUndefined();
});

test('what a crashed plugin added is removed', async () => {
  const heard: string[] = [];
  const contents = definePlugin({
    blocks: [{ name: 'wave', palette: 'waves', shape: 'command' }],
    start(api) {
      api.messages.on('run.started', (message) => heard.push(message.name));
      throw new Error('broken on purpose');
    },
  });
  const kernel = await startTestPlugins([makePlugin('sea', { contents })], ['sea']);

  kernel.messages.send('run.started', null);
  await messagesDelivered();

  expect(kernel.registry.blocks.size).toBe(0);
  expect(heard).toEqual([]);
});

test('a start that takes longer than 10 s counts as a crash', async () => {
  vi.useFakeTimers();
  const neverEnds = { start: () => new Promise<void>(() => undefined) };
  const loading = startTestPlugins([makePlugin('slow', { contents: neverEnds })], ['slow']);

  await vi.advanceTimersByTimeAsync(10_000);
  const kernel = await loading;

  expect(kernel.turnedOff[0]?.reason).toBe('crashed');
});

test('a plugin that fails to download is off, and the reason says so', async () => {
  const offline = { ...makePlugin('sound'), load: () => Promise.reject(new Error('offline')) };

  const kernel = await startTestPlugins([offline], ['sound']);

  expect(kernel.turnedOff).toEqual([
    { plugin: 'sound', reason: 'notDownloaded', error: new Error('offline') },
  ]);
});
