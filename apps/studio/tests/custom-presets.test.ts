import { choosePlugins, readPresetFile, writePresetFile } from '@rbs/kernel';
import type { PresetChanges } from '@rbs/kernel';
import type { UserSettings } from '@rbs/app';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makePresetActions } from '../src/app/custom-presets';
import { makePluginSet } from '../src/app/plugin-set';
import type { PluginSet } from '../src/app/plugin-set';
import { readCustomPresets, readPresetChoice } from '../src/presets/preset-choice';
import { findPreset } from '../src/presets/shipped-presets';
import { startTestBase } from './test-base';

const NO_CHANGES: PresetChanges = { pluginsOn: [], pluginsOff: [] };

// User settings kept in memory, as one browser's storage would keep them.
function makeMemorySettings(): UserSettings {
  let values: Record<string, PlainValue> = {};
  return {
    read: () => values,
    subscribe: () => () => undefined,
    change(name, value) {
      values = { ...values, [name]: value };
      return Promise.resolve();
    },
  };
}

// One browser: its own storage and plugin set, starting on a shipped preset.
async function startBrowser(presetId: string) {
  const preset = findPreset(presetId, []);
  const base = await startTestBase(choosePlugins(preset, NO_CHANGES));
  const userSettings = makeMemorySettings();
  const pluginSet = makePluginSet({
    first: { base, preset, changes: NO_CHANGES },
    userSettings,
    beforeRebuild: () => Promise.resolve(),
    afterRebuild: () => undefined,
  });
  return { pluginSet, userSettings, presets: makePresetActions(pluginSet, userSettings) };
}

function rebuilt(pluginSet: PluginSet): Promise<void> {
  return new Promise((resolve) => {
    const stop = pluginSet.subscribe(() => {
      stop();
      resolve();
    });
  });
}

test('"A custom preset round-trips through a file": a teacher saves one, a student opens it in another browser', async () => {
  const teacher = await startBrowser('music');
  teacher.pluginSet.turnOff(['drums']);
  await rebuilt(teacher.pluginSet);
  const file = teacher.presets.save('My Class');
  const student = await startBrowser('starter');

  const opened = student.presets.open(file);
  opened.switchTo();
  await rebuilt(student.pluginSet);

  expect(opened.name).toBe('My Class');
  const plugins = (pluginSet: PluginSet) =>
    pluginSet.read().base.kernel.plugins.map((on) => on.info.name);
  expect(plugins(student.pluginSet)).toEqual(plugins(teacher.pluginSet));
  expect(student.pluginSet.read().preset.name).toBe('My Class');
});

test('an opened preset is kept in browser storage and chosen again on the next start', async () => {
  const teacher = await startBrowser('art');
  const student = await startBrowser('music');
  student.presets.open(teacher.presets.save('Drawing club')).switchTo();
  await rebuilt(student.pluginSet);

  const values = student.userSettings.read();
  const nextStart = findPreset(readPresetChoice(values).presetId ?? '', readCustomPresets(values));

  expect(nextStart.name).toBe('Drawing club');
  expect(readPresetChoice(values).changes).toEqual(NO_CHANGES);
});

test("the teacher's settings travel in the preset, but theme and language stay each person's own", async () => {
  const teacher = await startBrowser('music');
  await teacher.userSettings.change('app.blockSize', 'large');
  await teacher.userSettings.change('music.pitch-names', 'letters');
  await teacher.userSettings.change('app.theme', 'dark');
  await teacher.userSettings.change('app.language', 'es');

  const preset = readPresetFile(teacher.presets.save('My Class'));

  expect(preset.settings.app).toEqual({ blockSize: 'large' });
  expect(preset.settings.music).toEqual({ 'pitch-names': 'letters' });
});

test('a setting value that breaks its rules stays out of the preset', async () => {
  const teacher = await startBrowser('starter');
  await teacher.userSettings.change('app.textSize', 'enormous');

  const preset = readPresetFile(teacher.presets.save('My Class'));

  expect(preset.settings.app).toEqual({ blockSize: 'large', textSize: 'large' });
});

test('opening a file that is not a preset is refused', async () => {
  const student = await startBrowser('music');

  expect(() => student.presets.open('{"format": 1}')).toThrow();
});

test('an opened preset with a shipped id is renamed, so the shipped preset stays the same', async () => {
  const student = await startBrowser('starter');
  const file = writePresetFile({ ...findPreset('art', []), name: 'Not really music', id: 'music' });

  student.presets.open(file).switchTo();
  await rebuilt(student.pluginSet);

  const values = student.userSettings.read();
  expect(readPresetChoice(values).presetId).toBe('custom-music');
  expect(findPreset('music', readCustomPresets(values)).name).toBe(findPreset('music', []).name);
  expect(findPreset('custom-music', readCustomPresets(values)).name).toBe('Not really music');
});

test('a shipped preset is found first, even if a stored custom preset has its id', () => {
  const shadow = { ...findPreset('art', []), id: 'music', name: 'Shadow' };

  expect(findPreset('music', [shadow]).name).toBe(findPreset('music', []).name);
});
