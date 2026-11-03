import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import memory from '../memory';
import english from '../text/en.json' with { type: 'json' };

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const NAME_RULE = /^[a-z][a-z0-9-]*$/;
const blocks = main.blocks ?? [];

function readCodeFiles(): string[] {
  const rootFiles = readdirSync(PLUGIN_FOLDER).filter((file) => file.endsWith('.ts'));
  const blockFiles = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => `blocks/${file}`);
  return [...rootFiles, ...blockFiles].map((file) =>
    readFileSync(new URL(file, PLUGIN_FOLDER), 'utf8'),
  );
}

function findErrorCodes(): string[] {
  const codes = readCodeFiles().flatMap((code) => {
    return [...code.matchAll(/ctx\.fail\('([A-Za-z]+)'/g)].map((match) => match[1] ?? '');
  });
  return [...new Set(codes)].sort();
}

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

test('every block has an English label and help text', () => {
  for (const block of blocks) {
    expect(english).toHaveProperty([block.name, 'label']);
    expect(english).toHaveProperty([block.name, 'help']);
  }
});

test('every slot has an English name', () => {
  for (const block of blocks) {
    for (const slot of Object.keys(block.slots ?? {})) {
      expect(english).toHaveProperty([block.name, 'slots', slot]);
    }
  }
});

test('every mouth of a block with two or more mouths has an English label', () => {
  for (const block of blocks) {
    const mouths = 'mouths' in block ? (block.mouths ?? []) : [];
    if (mouths.length < 2) continue;
    for (const mouth of mouths) expect(english).toHaveProperty([block.name, 'mouths', mouth]);
  }
});

test('every block sits in a palette that main.ts lists', () => {
  const paletteNames = (main.palettes ?? []).map((palette) => palette.name);

  for (const block of blocks) expect(paletteNames).toContain(block.palette);
});

test('every palette has a colour in colors.ts and an English name', () => {
  for (const palette of main.palettes ?? []) {
    expect(colors).toHaveProperty(palette.color);
    expect(english.palettes).toHaveProperty(palette.name);
  }
});

test('main.ts hands over the colours from colors.ts', () => {
  expect(main.colors).toBe(colors);
});

test('every error code the blocks use has English words, and no words are left unused', () => {
  expect(findErrorCodes()).toEqual(Object.keys(english.errors).sort());
});

test('logic sends logic.printed, logic.passStarted and logic.loopEnded and reports the broadcast trigger', () => {
  expect(main.messages).toEqual(['printed', 'passStarted', 'loopEnded']);
  expect(main.triggers).toEqual([{ name: 'broadcast' }]);
});

test('a new thread starts with no thread variables, no action calls and no switches', () => {
  expect(memory.thread).toEqual({ variables: {}, calls: [], switches: [] });
});

test('shared memory starts with no global variables and no listeners, so Play starts afresh', () => {
  expect(memory.shared).toEqual({
    variables: {},
    listeners: [],
    latestBroadcasts: { time: 0, names: [] },
  });
});
