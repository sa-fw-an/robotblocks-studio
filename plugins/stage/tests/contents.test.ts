import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import main from '../main';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage-size';

const PLUGIN_FOLDER = new URL('..', import.meta.url);
const blocks = main.blocks ?? [];

test('every stage block exists', () => {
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

test('no stage code names turtles', () => {
  expect(findCodeLinesNaming(/turtle/i)).toEqual([]);
});

test('the stage piece keeps the stage’s shape in the stage space', () => {
  expect(main.pieces?.find((piece) => piece.space === 'stage')).toMatchObject({
    name: 'stage',
    aspectRatio: STAGE_WIDTH / STAGE_HEIGHT,
  });
});
