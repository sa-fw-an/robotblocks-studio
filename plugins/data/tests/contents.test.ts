import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import english from '../text/en.json' with { type: 'json' };

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const NAME_RULE = /^[a-z][a-z0-9-]*$/;
const blocks = main.blocks ?? [];

// The released block names. Released names never change, so this list only grows.
const HEAP_BLOCKS = [
  'push',
  'pop',
  'index',
  'set-entry',
  'length',
  'is-empty',
  'empty',
  'reverse',
  'heap',
  'show-heap',
  'save-heap',
  'set-heap',
  'load-heap',
  'load-heap-from-web',
  'save-heap-to-web',
];
const DICTIONARY_BLOCKS = [
  'set',
  'get',
  'dictionary',
  'show-dictionary',
  'save-dictionary',
  'set-dictionary',
  'load-dictionary',
];

function namesIn(palette: string): string[] {
  return blocks.filter((block) => block.palette === palette).map((block) => block.name);
}

function findErrorCodes(): string[] {
  const rootFiles = readdirSync(PLUGIN_FOLDER).filter((file) => file.endsWith('.ts'));
  const blockFiles = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => `blocks/${file}`);
  const codes = [...rootFiles, ...blockFiles].flatMap((file) => {
    const code = readFileSync(new URL(file, PLUGIN_FOLDER), 'utf8');
    // A block fails with `ctx.fail('code')`; a service hands it a code as `failCode: 'code'`.
    const found = code.matchAll(/(?:ctx\.fail\(|failCode: )'([A-Za-z]+)'/g);
    return [...found].map((match) => match[1] ?? '');
  });
  return [...new Set(codes)].sort();
}

test('every heap and dictionary block exists, in its palette, by its exact name', () => {
  expect(namesIn('heap')).toEqual(HEAP_BLOCKS);
  expect(namesIn('dictionary')).toEqual(DICTIONARY_BLOCKS);
});

test('main.ts lists every block file, each under its own file name', () => {
  const fileNames = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => file.slice(0, -3));

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('every block and slot name uses lowercase letters, digits and dashes', () => {
  for (const block of blocks) {
    for (const name of [block.name, ...Object.keys(block.slots ?? {})]) {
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
