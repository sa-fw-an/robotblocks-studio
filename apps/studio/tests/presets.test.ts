import { readFileSync } from 'node:fs';
import { readPresetFile } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

const SHIPPED_PRESETS = ['starter', 'music', 'art', 'studio'];
// Studio lists plugins other lanes are still building; a plugin not in the catalog is turned off (03 §10.2).
const PRESETS_OF_BUILT_PLUGINS = ['starter', 'music', 'art'];
const CATALOG_NAMES = catalog.map((entry) => entry.info.name);

function readShippedFile(id: string): string {
  return readFileSync(new URL(`../../../presets/${id}.json`, import.meta.url), 'utf8');
}

// Every plugin the set needs, found by walking `needs` in the catalog (03 §8.1).
function withNeeds(chosen: readonly string[]): string[] {
  const set = new Set(chosen);
  for (const name of set) {
    const info = catalog.find((entry) => entry.info.name === name)?.info;
    for (const need of info?.needs ?? []) set.add(need);
  }
  return [...set];
}

test.each(SHIPPED_PRESETS)('the shipped %s preset file has its own id', (id) => {
  expect(readPresetFile(readShippedFile(id)).id).toBe(id);
});

test.each(PRESETS_OF_BUILT_PLUGINS)(
  'the shipped %s preset picks only plugins in the catalog',
  (id) => {
    const preset = readPresetFile(readShippedFile(id));
    expect(preset.plugins.filter((plugin) => !CATALOG_NAMES.includes(plugin))).toEqual([]);
  },
);

test('the Studio preset picks every plugin in the catalog (11 §8)', () => {
  const studio = readPresetFile(readShippedFile('studio'));
  expect(CATALOG_NAMES.filter((plugin) => !studio.plugins.includes(plugin))).toEqual([]);
});

test.each(SHIPPED_PRESETS)(
  'the shipped %s preset never gives a plugin both only and hide',
  (id) => {
    // JSON.parse only ever makes plain values.
    const file = JSON.parse(readShippedFile(id)) as PlainValue;
    const blocks = isPlainObject(file) && isPlainObject(file.blocks) ? file.blocks : {};
    const both = Object.values(blocks).filter(
      (choice) => isPlainObject(choice) && 'only' in choice && 'hide' in choice,
    );
    expect(both).toEqual([]);
  },
);

test('Art stays sound-free (12 §7)', () => {
  const art = readPresetFile(readShippedFile('art'));
  expect(withNeeds(art.plugins)).not.toContain('sound');
});
