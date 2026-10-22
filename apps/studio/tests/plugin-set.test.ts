import { choosePlugins } from '@rbs/kernel';
import type { PresetChanges } from '@rbs/kernel';
import type { UserSettings } from '@rbs/app';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makePluginSet } from '../src/app/plugin-set';
import type { PluginSet } from '../src/app/plugin-set';
import { withPresetUnderneath } from '../src/app/settings-with-preset';
import { answerWelcome } from '../src/app/welcome-answer';
import { readPresetChoice } from '../src/presets/preset-choice';
import { findPreset } from '../src/presets/shipped-presets';
import { startTestBase } from './test-base';

const NO_CHANGES: PresetChanges = { pluginsOn: [], pluginsOff: [] };

// User settings kept in memory, as browser storage would keep them.
function makeMemorySettings(): UserSettings {
  let values: Record<string, PlainValue> = {};
  const listeners = new Set<() => void>();
  return {
    read: () => values,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change(name, value) {
      values = { ...values, [name]: value };
      for (const listener of listeners) listener();
      return Promise.resolve();
    },
  };
}

async function startPluginSet(presetId: string) {
  const preset = findPreset(presetId, []);
  const base = await startTestBase(choosePlugins(preset, NO_CHANGES), [], {
    presetSettings: preset.settings,
  });
  const userSettings = makeMemorySettings();
  let rebuildCount = 0;
  const pluginSet = makePluginSet({
    first: { base, preset, changes: NO_CHANGES },
    userSettings,
    beforeRebuild: () => Promise.resolve(),
    afterRebuild: () => (rebuildCount += 1),
  });
  return { pluginSet, userSettings, rebuilds: () => rebuildCount };
}

function rebuilt(pluginSet: PluginSet): Promise<void> {
  return new Promise((resolve) => {
    const stop = pluginSet.subscribe(() => {
      stop();
      resolve();
    });
  });
}

function pluginsOn(pluginSet: PluginSet): string[] {
  return pluginSet.read().base.kernel.plugins.map(({ info }) => info.name);
}

test('choosing a preset rebuilds with its plugins and stores the choice (03 §11.3)', async () => {
  const { pluginSet, userSettings } = await startPluginSet('music');

  void pluginSet.choosePreset('art');
  await rebuilt(pluginSet);

  expect(pluginsOn(pluginSet)).not.toContain('sound');
  expect(readPresetChoice(userSettings.read()).presetId).toBe('art');
});

test("the user's changes stay on top when the preset changes (03 §11.3)", async () => {
  const { pluginSet, userSettings } = await startPluginSet('art');
  pluginSet.turnOn(['music']);
  await rebuilt(pluginSet);

  void pluginSet.choosePreset('starter');
  await rebuilt(pluginSet);

  expect(readPresetChoice(userSettings.read()).changes.pluginsOn).toEqual(['music']);
  expect(pluginsOn(pluginSet)).toContain('music');
});

test('toggles made during a rebuild are all kept, in one more rebuild (03 §15)', async () => {
  const { pluginSet, rebuilds } = await startPluginSet('art');

  pluginSet.turnOn(['sound']);
  pluginSet.turnOn(['music']);
  pluginSet.turnOff(['turtle']);
  await rebuilt(pluginSet);
  await rebuilt(pluginSet);

  expect(pluginsOn(pluginSet)).toEqual(expect.arrayContaining(['sound', 'music']));
  expect(pluginsOn(pluginSet)).not.toContain('turtle');
  expect(rebuilds()).toBe(1);
});

test('Reset to preset clears the changes (03 §11.3)', async () => {
  const { pluginSet, userSettings } = await startPluginSet('art');
  pluginSet.turnOn(['music']);
  await rebuilt(pluginSet);

  pluginSet.resetToPreset();
  await rebuilt(pluginSet);

  expect(readPresetChoice(userSettings.read()).changes).toEqual(NO_CHANGES);
  expect(pluginsOn(pluginSet)).not.toContain('music');
});

test("the window's settings show the preset's values until the user changes them", async () => {
  const { pluginSet, userSettings } = await startPluginSet('starter');
  const windowSettings = withPresetUnderneath(userSettings, pluginSet);
  const textSizeFromPreset = windowSettings.read()['app.textSize'];

  await windowSettings.change('app.textSize', 'small');

  expect(textSizeFromPreset).toBe('large');
  expect(windowSettings.read()['app.textSize']).toBe('small');
});

test('choosing a preset settles once the app is built for it', async () => {
  const { pluginSet } = await startPluginSet('music');

  await pluginSet.choosePreset('art');

  expect(pluginsOn(pluginSet)).not.toContain('sound');
});

test('answering the welcome tells the plugins of the chosen preset, after the rebuild (09 §11.4)', async () => {
  const { pluginSet } = await startPluginSet('music');
  const heardBy: string[][] = [];
  pluginSet.read().base.kernel.messages.on('app.welcomed', () => {
    heardBy.push(pluginsOn(pluginSet));
  });

  await answerWelcome(pluginSet, 'art');

  expect(heardBy).toHaveLength(1);
  expect(heardBy[0]).not.toContain('sound');
});
