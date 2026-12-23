import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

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

test('main.ts adds one palette, with its colour and icon', () => {
  expect(main.palettes).toEqual([{ name: 'sensors', color: 'sensors', icon: 'cursor' }]);
});

test('every trigger a Start block listens for is an outside trigger of this plugin', () => {
  const outside = (main.triggers ?? []).map((trigger) => `sensors.${trigger.name}`);
  for (const block of blocks) {
    if (block.shape !== 'start' || typeof block.trigger !== 'object') continue;
    expect(outside).toContain(block.trigger.on);
  }
  expect(main.triggers?.every((trigger) => trigger.outside === true)).toBe(true);
});
