import { defineBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { findPalette } from '../palette-names';

// Blocks as `api.blocks.list()` gives them; only their names and palettes matter here.
function listed(...blocks: [string, string][]) {
  return blocks.map(([name, palette]) => ({
    name,
    definition: defineBlock({ name, palette, shape: 'command', run: () => undefined }),
  }));
}

const BLOCKS = listed(
  ['logic.repeat', 'flow'],
  ['music.note', 'rhythm'],
  ['ai.tune-maker', 'tools.tools'],
  ['ensemble.new-thread', 'ensemble'],
);

test('a palette is found by its short name or full name, in any case', () => {
  expect(findPalette('rhythm', BLOCKS)).toBe('music.rhythm');
  expect(findPalette(' Flow ', BLOCKS)).toBe('logic.flow');
  expect(findPalette('music.rhythm', BLOCKS)).toBe('music.rhythm');
});

test("an older project's palette names find ours: widgets are tools, mouse is ensemble", () => {
  expect(findPalette('widgets', BLOCKS)).toBe('tools.tools');
  expect(findPalette('mouse', BLOCKS)).toBe('ensemble.ensemble');
});

test('a name no palette has finds none', () => {
  expect(findPalette('pitch', BLOCKS)).toBeUndefined();
});
