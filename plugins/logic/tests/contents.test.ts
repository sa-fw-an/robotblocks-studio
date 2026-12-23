import { expect, test } from 'vitest';
import main from '../main';
import memory from '../memory';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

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
