import { choosePlugins } from '@rbs/kernel';
import { expect, test } from 'vitest';
import { makePluginSwitches } from '../src/app/plugin-switches';
import { findPreset } from '../src/presets/shipped-presets';
import { startTestBase } from './test-base';

const NO_CHANGES = { pluginsOn: [], pluginsOff: [] };

async function switchesFor(presetId: string, turnedOn: string[] = [], done: string[] = []) {
  const preset = findPreset(presetId, []);
  const base = await startTestBase(choosePlugins(preset, NO_CHANGES), [], {
    presetSettings: preset.settings,
  });
  const pluginSet = {
    turnOn: (plugins: readonly string[]) => turnedOn.push(...plugins),
    turnOff: () => done.push('turned off'),
  };
  return makePluginSwitches(
    { pluginSet, offer: { dismiss: () => done.push('offer closed') } },
    { base, preset, changes: NO_CHANGES },
  );
}

test('the switches list every plugin in the catalog, on or off', async () => {
  const switches = await switchesFor('art');

  const sound = switches.list.find(({ info }) => info.name === 'sound');
  const turtle = switches.list.find(({ info }) => info.name === 'turtle');
  expect(sound).toMatchObject({ isOn: false, isInPreset: false });
  expect(turtle).toMatchObject({ isOn: true, isInPreset: true });
});

test('turning a plugin on from the switches asks the plugin set', async () => {
  const turnedOn: string[] = [];
  const switches = await switchesFor('art', turnedOn);

  switches.turnOn(['sound']);

  expect(turnedOn).toEqual(['sound']);
});

test('turning a plugin off also closes the offer to turn it on for the open project', async () => {
  const done: string[] = [];
  const switches = await switchesFor('art', [], done);

  switches.turnOff(['turtle']);

  expect(done).toEqual(['offer closed', 'turned off']);
});
