import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { createPlugin, findNameProblem } from '../new-plugin.ts';

function makeEmptyFolder(): string {
  return mkdtempSync(join(tmpdir(), 'rbs-plugins-'));
}

test('a lowercase name with dashes is fine', () => {
  expect(findNameProblem('drum-kit')).toBeUndefined();
});

test('a name with capitals is refused', () => {
  expect(findNameProblem('DrumKit')).toContain('lowercase');
});

test("a base topic name like 'time' is refused", () => {
  expect(findNameProblem('time')).toContain('taken by the base');
});

test('a new plugin has its name filled in everywhere', () => {
  const pluginFolder = createPlugin('demo', makeEmptyFolder());

  expect(readFileSync(join(pluginFolder, 'plugin.ts'), 'utf8')).toContain("name: 'demo'");
  expect(readFileSync(join(pluginFolder, 'package.json'), 'utf8')).toContain('@rbs/plugin-demo');
  expect(readFileSync(join(pluginFolder, 'text/en.json'), 'utf8')).not.toContain('__name__');
});

test('a new plugin names the group Settings lists it under', () => {
  const pluginFolder = createPlugin('demo', makeEmptyFolder());

  expect(readFileSync(join(pluginFolder, 'plugin.ts'), 'utf8')).toContain("group: 'blocks'");
});

test('a new plugin comes with main.ts', () => {
  const pluginFolder = createPlugin('demo', makeEmptyFolder());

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
