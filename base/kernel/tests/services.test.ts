import { definePlugin } from '@rbs/plugin-api';
import type { ServiceName } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makePlugin, startTestPlugins } from './test-plugins';

type BellService = { ring(): string };
const BELL: ServiceName<BellService> = 'bell';

const bellPlugin = makePlugin('bell', {
  contents: definePlugin({
    start(api) {
      api.services.provide('bell', { ring: () => 'ding' });
    },
  }),
});

test('a plugin gets a service from a plugin in its needs', async () => {
  const catalog = [bellPlugin, makePlugin('clock', { needs: ['bell'] })];

  const kernel = await startTestPlugins(catalog, ['clock']);

  expect(kernel.apiFor('clock').services.get(BELL).ring()).toBe('ding');
});

test('find gives a service from an optional need that is on', async () => {
  const catalog = [bellPlugin, makePlugin('clock', { optionalNeeds: ['bell'] })];

  const kernel = await startTestPlugins(catalog, ['clock', 'bell']);

  expect(kernel.apiFor('clock').services.find(BELL)?.ring()).toBe('ding');
});

test('find gives undefined when the optional need is off', async () => {
  const catalog = [bellPlugin, makePlugin('clock', { optionalNeeds: ['bell'] })];

  const kernel = await startTestPlugins(catalog, ['clock']);

  expect(kernel.apiFor('clock').services.find(BELL)).toBeUndefined();
});

test('asking for a service from a plugin not in needs throws', async () => {
  const kernel = await startTestPlugins([bellPlugin, makePlugin('clock')], ['clock', 'bell']);

  expect(() => kernel.apiFor('clock').services.get(BELL)).toThrow(
    'clock asked for "bell", but bell is not in its needs',
  );
});

test('a service can only be given during start', async () => {
  const kernel = await startTestPlugins([makePlugin('bell')], ['bell']);

  expect(() => {
    kernel.apiFor('bell').services.provide('bell', {});
  }).toThrow('bell gave "bell" after start');
});

test("a plugin can't give a service under another plugin's name", async () => {
  const thief = definePlugin({
    start(api) {
      api.services.provide('bell', {});
    },
  });

  const kernel = await startTestPlugins([makePlugin('clock', { contents: thief })], ['clock']);

  expect(kernel.turnedOff).toEqual([
    {
      plugin: 'clock',
      reason: 'crashed',
      error: new Error(`clock can't give "bell": it isn't clock's name`),
    },
  ]);
});

test('a plugin may give services named after it, like bell.loud', async () => {
  const loudBell = definePlugin({
    start(api) {
      api.services.provide('bell.loud', {});
    },
  });

  const kernel = await startTestPlugins([makePlugin('bell', { contents: loudBell })], ['bell']);

  expect(kernel.registry.services.has('bell.loud')).toBe(true);
});
