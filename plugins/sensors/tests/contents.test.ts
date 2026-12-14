import { readdirSync } from 'node:fs';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import arabic from '../text/ar.json' with { type: 'json' };
import english from '../text/en.json' with { type: 'json' };
import spanish from '../text/es.json' with { type: 'json' };

const blocks = main.blocks ?? [];

function keysOf(words: PlainValue, prefix = ''): string[] {
  if (!isPlainObject(words)) return [prefix];
  return Object.entries(words).flatMap(([key, value]) => keysOf(value, `${prefix}.${key}`));
}

test('main.ts lists every block file, each under its own file name', () => {
  const fileNames = readdirSync(new URL('../blocks', import.meta.url)).map((file) =>
    file.slice(0, -3),
  );

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('every sensors block exists: the sensors blocks, with ask and answer for typed input', () => {
  expect(blocks.map((block) => [block.name, block.shape])).toEqual([
    ['when-key-pressed', 'start'],
    ['when-clicked', 'start'],
    ['when-turtle-clicked', 'start'],
    ['when-cursor-over', 'start'],
    ['when-cursor-out', 'start'],
    ['when-cursor-down', 'start'],
    ['when-cursor-up', 'start'],
    ['key', 'value'],
    ['key-code', 'value'],
    ['mouse-x', 'value'],
    ['mouse-y', 'value'],
    ['mouse-down', 'yes-no'],
    ['time', 'value'],
    ['pixel-color', 'value'],
    ['pixel-red', 'value'],
    ['pixel-green', 'value'],
    ['pixel-blue', 'value'],
    ['ask', 'command'],
    ['answer', 'value'],
  ]);
});

test('the key blocks say they read keys, so Space reaches the program while it runs', () => {
  const keyReaders = blocks.filter((block) => block.readsKeys === true);

  expect(keyReaders.map((block) => block.name)).toEqual(['when-key-pressed', 'key', 'key-code']);
});

test('every block has an English label, help text and slot names', () => {
  for (const block of blocks) {
    expect(english).toHaveProperty([block.name, 'label']);
    expect(english).toHaveProperty([block.name, 'help']);
    for (const slot of Object.keys(block.slots ?? {})) {
      expect(english).toHaveProperty([block.name, 'slots', slot]);
    }
  }
});

test('Spanish and Arabic have every English word', () => {
  expect(keysOf(spanish)).toEqual(keysOf(english));
  expect(keysOf(arabic)).toEqual(keysOf(english));
});

test('the palette has a colour in colors.ts and an English name', () => {
  expect(main.palettes).toEqual([{ name: 'sensors', color: 'sensors', icon: 'cursor' }]);
  expect(colors).toHaveProperty('sensors');
  expect(english.palettes).toHaveProperty('sensors');
});

test('every trigger a Start block listens for is an outside trigger of this plugin', () => {
  const outside = (main.triggers ?? []).map((trigger) => `sensors.${trigger.name}`);
  for (const block of blocks) {
    if (block.shape !== 'start' || typeof block.trigger !== 'object') continue;
    expect(outside).toContain(block.trigger.on);
  }
  expect(main.triggers?.every((trigger) => trigger.outside === true)).toBe(true);
});
