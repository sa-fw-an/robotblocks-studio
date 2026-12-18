import { runHeadless } from '@rbs/engine';
import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { SettingDefinition } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { expect, test } from 'vitest';
import { makeTestPlugin, openProject, startTestBase } from './test-base';

const SPEED = {
  name: 'speed',
  label: 'snail.settings.speed.label',
  scope: 'project',
  type: 'number',
  default: 1,
  rules: { min: 1, max: 10 },
} satisfies SettingDefinition;

const sayBlock = defineBlock({
  name: 'say-speed',
  palette: 'snail',
  shape: 'command',
  run(ctx) {
    ctx.send('snail.said', ctx.setting(SPEED));
  },
});

const goBlock = defineBlock({ name: 'go', palette: 'snail', shape: 'start', trigger: 'play' });

const snail = makeTestPlugin(
  'snail',
  [],
  definePlugin({ settings: [SPEED], blocks: [goBlock, sayBlock], messages: ['said'] }),
);

async function startWithSpeed(savedSpeed: number) {
  const base = await startTestBase(['snail'], [snail]);
  const project = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });
  const blocks = {
    s1: { name: 'snail.go', inside: { do: 'a1' } },
    a1: { name: 'snail.say-speed' },
  };
  const stacks = [{ top: 's1', x: 0, y: 0 }];
  const settings = { snail: { speed: savedSpeed } };
  openProject(base, JSON.stringify({ ...project, settings, blocks, stacks }));
  return base;
}

test("a plugin reads its project setting from the open project's settings", async () => {
  const base = await startWithSpeed(4);

  expect(base.kernel.apiFor('snail').settings.read(SPEED)).toBe(4);
});

test("a saved value that breaks the setting's rules reads as its default", async () => {
  const base = await startWithSpeed(99);

  expect(base.kernel.apiFor('snail').settings.read(SPEED)).toBe(1);
});

test('a block reads its own plugin setting with ctx.setting', async () => {
  const base = await startWithSpeed(7);

  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.messages.find((message) => message.name === 'snail.said')?.data).toBe(7);
});

const SHELL = {
  name: 'shell',
  label: 'snail.settings.shell.label',
  scope: 'user',
  type: 'choice',
  default: 'brown',
  choices: ['brown', 'spotted', 'striped'],
} satisfies SettingDefinition;

const shellSnail = makeTestPlugin('snail', [], definePlugin({ settings: [SPEED, SHELL] }));

function startWithSettings(settings: Parameters<typeof startTestBase>[2]) {
  return startTestBase(['snail'], [shellSnail], settings);
}

test("a project setting the project doesn't save reads the preset's value", async () => {
  const base = await startWithSettings({ presetSettings: { snail: { speed: 3 } } });

  expect(base.kernel.apiFor('snail').settings.read(SPEED)).toBe(3);
});

test("the project's value wins over the preset's", async () => {
  const base = await startWithSpeed(4);

  const rebuilt = await base.rebuild({
    chosen: ['snail'],
    presetSettings: { snail: { speed: 3 } },
  });

  expect(rebuilt.kernel.apiFor('snail').settings.read(SPEED)).toBe(4);
});

test("a user setting reads the user's value, else the preset's, else its default", async () => {
  const preset = { snail: { shell: 'spotted' } };
  const withUser = await startWithSettings({
    presetSettings: preset,
    userValues: { 'snail.shell': 'striped' },
  });
  const withPreset = await startWithSettings({ presetSettings: preset });
  const withNothing = await startWithSettings({});

  expect(withUser.kernel.apiFor('snail').settings.read(SHELL)).toBe('striped');
  expect(withPreset.kernel.apiFor('snail').settings.read(SHELL)).toBe('spotted');
  expect(withNothing.kernel.apiFor('snail').settings.read(SHELL)).toBe('brown');
});

test("a broken user value is skipped for the preset's value", async () => {
  const base = await startWithSettings({
    presetSettings: { snail: { shell: 'spotted' } },
    userValues: { 'snail.shell': 'glowing' },
  });

  expect(base.kernel.apiFor('snail').settings.read(SHELL)).toBe('spotted');
});

const HOUSE = {
  name: 'house',
  label: 'snail.settings.house.label',
  scope: 'project',
  type: 'choice',
  default: 'round',
  choices: ['round', 'spiral'],
  moreChoices: (project) => {
    const names = project.pluginData.snail;
    return Array.isArray(names) ? names.filter((name) => typeof name === 'string') : [];
  },
} satisfies SettingDefinition;

const houseSnail = makeTestPlugin('snail', [], definePlugin({ settings: [HOUSE] }));

test('a choice the plugin adds from the project reads as saved, and one it lacks as the default', async () => {
  const base = await startTestBase(['snail'], [houseSnail]);
  const project = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });
  const pluginData = { snail: ['conch'] };
  openProject(
    base,
    JSON.stringify({ ...project, pluginData, settings: { snail: { house: 'conch' } } }),
  );

  expect(base.kernel.apiFor('snail').settings.read(HOUSE)).toBe('conch');

  openProject(base, JSON.stringify({ ...project, settings: { snail: { house: 'conch' } } }));
  expect(base.kernel.apiFor('snail').settings.read(HOUSE)).toBe('round');
});
