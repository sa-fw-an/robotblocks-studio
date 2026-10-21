import { readFileSync } from 'node:fs';
import { readPresetFile } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';

const SHIPPED_PRESETS = ['starter', 'music', 'art'];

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

test.each(SHIPPED_PRESETS)('the shipped %s preset picks only plugins in the catalog', (id) => {
  const preset = readPresetFile(readShippedFile(id));
  const names = catalog.map((entry) => entry.info.name);
  expect(preset.id).toBe(id);
  expect(preset.plugins.filter((plugin) => !names.includes(plugin))).toEqual([]);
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
