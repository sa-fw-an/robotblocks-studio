import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import english from '../text/en.json' with { type: 'json' };

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const NAME_RULE = /^[a-z][a-z0-9-]*$/;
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

function findErrorCodes(): string[] {
  const blockFiles = readdirSync(new URL('blocks', PLUGIN_FOLDER));
  const codes = blockFiles.flatMap((file) => {
    const code = readFileSync(new URL(`blocks/${file}`, PLUGIN_FOLDER), 'utf8');
    return [...code.matchAll(/ctx\.fail\('([A-Za-z]+)'/g)].map((match) => match[1] ?? '');
  });
  return [...new Set(codes)].sort();
}

test('every Step 3 turtle block exists, in its palette, by its exact name', () => {
  expect(namesIn('graphics')).toEqual(GRAPHICS_BLOCKS);
  expect(namesIn('pen')).toEqual(PEN_BLOCKS);
});

test('main.ts lists every block file, each under its own file name', () => {
  const fileNames = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => file.slice(0, -3));

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('every block, slot and mouth name uses lowercase letters, digits and dashes', () => {
  for (const block of blocks) {
    const mouths = 'mouths' in block ? (block.mouths ?? []) : [];
    for (const name of [block.name, ...Object.keys(block.slots ?? {}), ...mouths]) {
      expect(name).toMatch(NAME_RULE);
    }
  }
});

test('every block has an English label and help text, and every slot an English name', () => {
  for (const block of blocks) {
    expect(english).toHaveProperty([block.name, 'label']);
    expect(english).toHaveProperty([block.name, 'help']);
    for (const slot of Object.keys(block.slots ?? {})) {
      expect(english).toHaveProperty([block.name, 'slots', slot]);
    }
  }
});

test("every dropdown choice has English words, under the block's options", () => {
  for (const block of blocks) {
    for (const slot of Object.values(block.slots ?? {})) {
      if (slot.type !== 'dropdown' || !Array.isArray(slot.options)) continue;
      for (const option of slot.options) {
        expect(english).toHaveProperty([block.name, 'options', option]);
      }
    }
  }
});

test('every palette has a colour in colors.ts and an English name', () => {
  for (const palette of main.palettes ?? []) {
    expect(colors).toHaveProperty(palette.color);
    expect(english.palettes).toHaveProperty(palette.name);
  }
  expect(main.colors).toBe(colors);
});

test('every error code the blocks use has English words, and no words are left unused', () => {
  expect(findErrorCodes()).toEqual(Object.keys(english.errors).sort());
});
