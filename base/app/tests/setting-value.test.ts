import type { SettingDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listBaseSettings, readBaseSettings } from '../src/window/base-settings';
import { settingValue, storedValue } from '../src/window/setting-value';
import { makeStartProject } from './window-fakes';

const SLOW_SPEED = listBaseSettings(['en']).get('app.slowSpeed');
const DEPTH: SettingDefinition = {
  name: 'depth',
  label: 'sea.depth',
  scope: 'project',
  type: 'number',
  default: 3,
};

test('a stored value that fits the setting is used', () => {
  if (SLOW_SPEED === undefined) throw new Error('app.slowSpeed is missing');

  expect(settingValue(SLOW_SPEED, 1.5)).toBe(1.5);
});

test('"Unknown or broken stored value": the default is used', () => {
  if (SLOW_SPEED === undefined) throw new Error('app.slowSpeed is missing');

  expect(settingValue(SLOW_SPEED, 'fast')).toBe(0.5);
  expect(settingValue(SLOW_SPEED, 9)).toBe(0.5);
  expect(settingValue(SLOW_SPEED, undefined)).toBe(0.5);
});

test('a choice setting refuses a value that is not one of its choices', () => {
  const theme = listBaseSettings(['en']).get('app.theme');
  if (theme === undefined) throw new Error('app.theme is missing');

  expect(settingValue(theme, 'purple')).toBe('light');
  expect(settingValue(theme, 'dark')).toBe('dark');
});

test('a user setting is read from the user values by full name', () => {
  if (SLOW_SPEED === undefined) throw new Error('app.slowSpeed is missing');

  expect(storedValue('app.slowSpeed', SLOW_SPEED, { 'app.slowSpeed': 1 }, makeStartProject())).toBe(
    1,
  );
});

test('a project setting is read from the project settings under its plugin', () => {
  const project = makeStartProject({ sea: { depth: 8 } });

  expect(storedValue('sea.depth', DEPTH, {}, project)).toBe(8);
});

test('the server address is a text setting that starts empty, so no server is set', () => {
  const serverAddress = listBaseSettings(['en']).get('app.serverAddress');

  expect(serverAddress).toMatchObject({ type: 'text', scope: 'user', default: '' });
});

test('the language setting offers each language the base has words for', () => {
  const language = listBaseSettings(['en', 'es']).get('app.language');

  expect(language?.type === 'choice' && language.choices).toEqual(['en', 'es']);
});

test("the App's own settings use their defaults when nothing or something broken is stored", () => {
  expect(readBaseSettings({ 'app.theme': 'dark', 'app.slowSpeed': 'fast' }, ['en'])).toEqual({
    theme: 'dark',
    language: 'en',
    textSize: 'normal',
    blockStyle: 'soft',
    blockSize: 'normal',
    slowSpeed: 0.5,
  });
});

test('a stored Block style of Classic is kept; anything else is Soft', () => {
  expect(readBaseSettings({ 'app.blockStyle': 'classic' }, ['en']).blockStyle).toBe('classic');
  expect(readBaseSettings({ 'app.blockStyle': 'neon' }, ['en']).blockStyle).toBe('soft');
});

const SHELL: SettingDefinition = {
  name: 'shell',
  label: 'sea.shell',
  scope: 'project',
  type: 'choice',
  default: 'round',
  choices: ['round', 'spiral'],
  moreChoices: (project) => Object.keys(project.settings.sea ?? {}),
};

test('a choice the plugin adds from the project fits when the project is given', () => {
  const project = makeStartProject({ sea: { conch: true } });

  expect(settingValue(SHELL, 'conch', project)).toBe('conch');
  expect(settingValue(SHELL, 'conch')).toBe('round');
  expect(settingValue(SHELL, 'pearl', project)).toBe('round');
});
