import { expect, test } from 'vitest';
import main from '../main';

const blocks = main.blocks ?? [];

// The released block names. Released names never change, so this list only grows.
const GRAPHICS_BLOCKS = [
  'forward',
  'back',
  'left',
  'right',
  'set-heading',
  'set-xy',
  'arc',
  'bezier',
  'control-point-1',
  'control-point-2',
  'clear',
  'wrap',
  'x',
  'y',
  'heading',
  'get-value',
  'set-value',
  'change-value',
];
const PEN_BLOCKS = [
  'pen-up',
  'pen-down',
  'set-pen-size',
  'set-color',
  'set-hue',
  'set-shade',
  'set-grey',
  'set-translucency',
  'fill',
  'hollow-line',
  'set-font',
  'write',
  'color',
  'shade',
  'grey',
  'pen-color',
  'pen-size',
  'pen-red',
  'pen-green',
  'pen-blue',
];

function namesIn(palette: string): string[] {
  return blocks.filter((block) => block.palette === palette).map((block) => block.name);
}

test('every Step 3 turtle block exists, in its palette, by its exact name', () => {
  expect(namesIn('graphics')).toEqual(GRAPHICS_BLOCKS);
  expect(namesIn('pen')).toEqual(PEN_BLOCKS);
});
