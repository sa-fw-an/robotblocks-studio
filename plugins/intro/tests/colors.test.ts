import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BLOCK_WORDS, CLASSIC_BLOCKS, SOFT_BLOCKS, TURTLE } from '../colors';

// The film copies these colours, because a plugin may not import the app's theme or another plugin's files.
const lightTheme: unknown = JSON.parse(
  readFileSync(new URL('../../../base/app/src/themes/light.json', import.meta.url), 'utf8'),
);
const turtleColors = readFileSync(new URL('../../turtle/colors.ts', import.meta.url), 'utf8');

function pairsOf(table: unknown, names: string[]) {
  const all = new Map(Object.entries(table ?? {}));
  return Object.fromEntries(
    names.map((name) => {
      const { fill, stroke } = all.get(name) as { fill: string; stroke: string };
      return [name, { fill, stroke }];
    }),
  );
}

test("the film's block colours are the Light theme's Soft and Classic ones", () => {
  const theme = lightTheme as { blocks: unknown; softBlocks: unknown; blockText: string };

  expect(SOFT_BLOCKS).toEqual(pairsOf(theme.softBlocks, Object.keys(SOFT_BLOCKS)));
  expect(CLASSIC_BLOCKS).toEqual(pairsOf(theme.blocks, Object.keys(CLASSIC_BLOCKS)));
  expect(BLOCK_WORDS).toBe(theme.blockText);
});

test("the film's turtle has the turtle plugin's colours", () => {
  for (const color of Object.values(TURTLE)) expect(turtleColors).toContain(`'${color}'`);
});
