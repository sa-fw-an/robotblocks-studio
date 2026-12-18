import { readFileSync } from 'node:fs';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { listUsableShortcuts } from '../../../base/app/src/window/plugin-shortcuts';
import { catalog } from '../src/catalog';
import { startTestBase } from './test-base';

const EVERY_PLUGIN = catalog.map((entry) => entry.info.name);

// The English words of a full text key, like `stage.shortcuts.clear.keys`, read from its plugin's en.json.
function englishFor(fullKey: string): string | undefined {
  const [plugin, ...path] = fullKey.split('.');
  const url = new URL(`../../../plugins/${plugin ?? ''}/text/en.json`, import.meta.url);
  // Our own words file, checked step by step below.
  let found = JSON.parse(readFileSync(url, 'utf8')) as PlainValue;
  for (const part of path) {
    if (!isPlainObject(found)) return undefined;
    found = found[part] ?? null;
  }
  return typeof found === 'string' ? found : undefined;
}

test("no plugin's shortcut clashes with the base's keys or another plugin's, and each is written as Alt and one key", async () => {
  const base = await startTestBase(EVERY_PLUGIN);
  const shortcuts = base.kernel.registry.shortcuts;

  const usable = listUsableShortcuts(shortcuts).map((each) => each.fullName);

  expect(usable).toEqual([...shortcuts.keys()]);
  expect(usable).toEqual(expect.arrayContaining(['stage.clear', 'export-blocks-image.svg']));
});

test("each plugin shortcut's English words show the keys it really uses", async () => {
  const base = await startTestBase(EVERY_PLUGIN);

  for (const shortcut of base.kernel.registry.shortcuts.values()) {
    expect(englishFor(`${shortcut.text}.keys`)).toBe(shortcut.keys);
    expect(englishFor(`${shortcut.text}.action`)).toBeTruthy();
  }
});
