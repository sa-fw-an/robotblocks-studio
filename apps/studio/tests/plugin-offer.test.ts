import { findPluginsToOffer } from '@rbs/kernel';
import { defineBlock, definePlugin } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { expect, test } from 'vitest';
import { makePluginOffer } from '../src/app/plugin-offer';
import { catalog } from '../src/catalog';
import { makeTestPlugin, messagesDelivered, startTestBase } from './test-base';

const snail = makeTestPlugin(
  'snail',
  [],
  definePlugin({
    blocks: [defineBlock({ name: 'crawl', palette: 'snail', shape: 'command' })],
  }),
);
const CATALOG_INFOS = [...catalog.map((entry) => entry.info), snail.info];

function projectUsingSnailAndRobot(): string {
  const empty = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });
  const blocks = { c1: { name: 'snail.crawl' }, r1: { name: 'robot.beep' } };
  const stacks = [
    { top: 'c1', x: 0, y: 0 },
    { top: 'r1', x: 0, y: 100 },
  ];
  const plugins = [{ name: 'robot', version: 1 }];
  return JSON.stringify({ ...empty, plugins, blocks, stacks });
}

async function openWithSnailOff() {
  const base = await startTestBase(['logic'], [snail]);
  const offer = makePluginOffer(base.kernel.messages, () => base.program.read());
  base.program.open(projectUsingSnailAndRobot());
  await messagesDelivered();
  const on = base.kernel.plugins.map(({ info }) => info.name);
  return { base, offer, toOffer: findPluginsToOffer(offer.read(), CATALOG_INFOS, on) };
}

test('Opening a project that uses a plugin that is off offers to turn it on; a plugin not in the catalog leaves placeholders.', async () => {
  const { base, toOffer } = await openWithSnailOff();

  expect(toOffer).toEqual({ canTurnOn: ['snail'], notInCatalog: ['robot'] });
  expect(base.programSetup.findBlock('robot.beep')).toBeUndefined();
});

test('turning the offered plugin on makes its blocks real, while the missing one stays a placeholder', async () => {
  const { base, toOffer } = await openWithSnailOff();

  const rebuilt = await base.rebuild({
    chosen: ['logic', ...toOffer.canTurnOn],
    presetSettings: {},
  });

  expect(rebuilt.programSetup.findBlock('snail.crawl')).toBeDefined();
  expect(rebuilt.programSetup.findBlock('robot.beep')).toBeUndefined();
});

test('Not now closes the offer', async () => {
  const { offer } = await openWithSnailOff();

  offer.dismiss();

  expect(offer.read()).toEqual([]);
});

test('merging a project that uses a plugin that is off offers to turn it on, as opening it does', async () => {
  const base = await startTestBase(['logic'], [snail]);
  const offer = makePluginOffer(base.kernel.messages, () => base.program.read());
  let idCount = 0;
  const makeId = () => {
    idCount += 1;
    return `m${idCount}`;
  };
  const merge = { label: '', at: { x: 0, y: 0 }, makeId, storedAssetHashes: new Set<string>() };

  base.program.merge(projectUsingSnailAndRobot(), merge);
  await messagesDelivered();

  expect(offer.read()).toContain('snail');
});
