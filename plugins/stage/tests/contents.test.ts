import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import main from '../main';
import { backgroundSetting } from '../settings';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage-size';
import english from '../text/en.json' with { type: 'json' };

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const blocks = main.blocks ?? [];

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

test('every block sits in the stage palette', () => {
  expect(main.palettes).toEqual([{ name: 'stage', color: 'stage', icon: 'stage' }]);
  for (const block of blocks) expect(block.palette).toBe('stage');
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

test('the stage window gets a View and a Clear button, in that order', () => {
  const buttons = main.pieces?.filter((piece) => piece.space === 'stage.buttons');

  expect(buttons?.map((piece) => piece.name)).toEqual(['view', 'clear']);
});
