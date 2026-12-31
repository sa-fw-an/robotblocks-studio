import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { createPlugin, findNameProblem } from '../new-plugin.ts';

function makeEmptyFolder(): string {
  return mkdtempSync(join(tmpdir(), 'rbs-plugins-'));
}

test('a plugin name is lowercase with dashes, and not one the base uses', () => {
  expect(findNameProblem('drum-kit')).toBeUndefined();
  expect(findNameProblem('DrumKit')).toContain('lowercase');
  expect(findNameProblem('time')).toContain('taken by the base');
});

test('a new plugin has its name filled in everywhere, a group for Settings, and main.ts', () => {
  const pluginFolder = createPlugin('demo', makeEmptyFolder());
  const label = readFileSync(join(pluginFolder, 'plugin.ts'), 'utf8');

  expect(label).toContain("name: 'demo'");
  expect(label).toContain("group: 'blocks'");
  expect(readFileSync(join(pluginFolder, 'package.json'), 'utf8')).toContain('@rbs/plugin-demo');
  expect(readFileSync(join(pluginFolder, 'text/en.json'), 'utf8')).not.toContain('__name__');
  expect(existsSync(join(pluginFolder, 'main.ts'))).toBe(true);
});

test('making a plugin that already exists fails', () => {
  const pluginsFolder = makeEmptyFolder();
  createPlugin('demo', pluginsFolder);

  expect(() => createPlugin('demo', pluginsFolder)).toThrow('already exists');
});

test('a new plugin has a words file for every language, Spanish and Arabic with every English key', () => {
  const pluginFolder = createPlugin('demo', makeEmptyFolder());
  const english = readFileSync(join(pluginFolder, 'text/en.json'), 'utf8');

  expect(readFileSync(join(pluginFolder, 'text/es.json'), 'utf8')).toBe(english);
  expect(readFileSync(join(pluginFolder, 'text/ar.json'), 'utf8')).toBe(english);
  expect(readFileSync(join(pluginFolder, 'text/de.json'), 'utf8')).toBe('{}\n');
  expect(existsSync(join(pluginFolder, 'text/zh-TW.json'))).toBe(true);
});
