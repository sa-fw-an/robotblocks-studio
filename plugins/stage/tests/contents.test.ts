import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import colors from '../colors';
import main from '../main';
import { backgroundSetting } from '../settings';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage-size';
import english from '../text/en.json' with { type: 'json' };

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const NAME_RULE = /^[a-z][a-z0-9-]*$/;
const blocks = main.blocks ?? [];

function findErrorCodes(): string[] {
  const blockFiles = readdirSync(new URL('blocks', PLUGIN_FOLDER));
  const codes = blockFiles.flatMap((file) => {
    const code = readFileSync(new URL(`blocks/${file}`, PLUGIN_FOLDER), 'utf8');
    return [...code.matchAll(/ctx\.fail\('([A-Za-z]+)'/g)].map((match) => match[1] ?? '');
  });
  return [...new Set(codes)].sort();
}

test('every first-release stage block exists', () => {
  expect(blocks.map((block) => block.name).sort()).toEqual(
    [
      'set-background',
      'fixed-color',
      'show-grid',
      'scroll',
      'left',
      'right',
      'top',
      'bottom',
      'width',
      'height',
    ].sort(),
  );
});

test('main.ts lists every block file, each under its own file name', () => {
  const fileNames = readdirSync(new URL('blocks', PLUGIN_FOLDER)).map((file) => file.slice(0, -3));

  expect(blocks.map((block) => block.name).sort()).toEqual(fileNames.sort());
});

test('every block and slot name uses lowercase letters, digits and dashes', () => {
  for (const block of blocks) {
    for (const name of [block.name, ...Object.keys(block.slots ?? {})])
      expect(name).toMatch(NAME_RULE);
  }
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

test('every dropdown choice has an English word', () => {
  for (const block of blocks) {
    for (const slot of Object.values(block.slots ?? {})) {
      if (!Array.isArray(slot.options)) continue;
      for (const id of slot.options) expect(english).toHaveProperty([block.name, 'options', id]);
    }
  }
});

test('every block sits in the stage palette, which has a colour and an English name', () => {
  expect(main.palettes).toEqual([{ name: 'stage', color: 'stage', icon: 'stage' }]);
  expect(main.colors).toBe(colors);
  expect(english.palettes).toHaveProperty('stage');
  for (const block of blocks) expect(block.palette).toBe('stage');
});

test('every error code the blocks use has English words, and no words are left unused', () => {
  expect(findErrorCodes()).toEqual(Object.keys(english.errors).sort());
});

test('every setting has an English label, and every background choice a word', () => {
  for (const setting of main.settings ?? []) {
    expect(english).toHaveProperty(setting.label.split('.').slice(1));
  }
  for (const choice of backgroundSetting.choices) {
    expect(english.settings.background).toHaveProperty(choice);
  }
});

// Comments may say what a sprite is for; code may not know it.
function findCodeLinesNaming(word: RegExp): string[] {
  const files = readdirSync(PLUGIN_FOLDER, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.tsx?$/.test(file) && !file.startsWith('tests') && !file.includes('node_modules'),
  );
  return files.flatMap((file) =>
    readFileSync(new URL(file, PLUGIN_FOLDER), 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\/\*\*|\*)/.test(line) && word.test(line)),
  );
}

test('"Stage has no idea turtles exist": no stage code names turtles', () => {
  expect(findCodeLinesNaming(/turtle/i)).toEqual([]);
});

test('stage gives the color slot type', () => {
  expect(main.slotTypes?.map((type) => [type.name, type.holds])).toEqual([
    ['color', 'stage.color'],
  ]);
});

test('the stage piece keeps the stage’s shape in the stage space', () => {
  expect(main.pieces?.find((piece) => piece.space === 'stage')).toMatchObject({
    name: 'stage',
    aspectRatio: STAGE_WIDTH / STAGE_HEIGHT,
  });
});

test('the stage window gets a Grid and a Clear button, in that order', () => {
  const buttons = main.pieces?.filter((piece) => piece.space === 'stage.buttons');

  expect(buttons?.map((piece) => piece.name)).toEqual(['grid', 'clear']);
});
