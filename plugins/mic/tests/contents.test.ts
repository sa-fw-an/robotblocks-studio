import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

test('every mic block exists: the values loudness and pitch heard', () => {
  expect(blocks.map((block) => [block.name, block.shape])).toEqual([
    ['loudness', 'value'],
    ['pitch-heard', 'value'],
  ]);
});

test('main.ts adds one palette, with its colour and icon', () => {
  expect(main.palettes).toEqual([{ name: 'mic', color: 'mic', icon: 'mic', area: 'sensors' }]);
});
