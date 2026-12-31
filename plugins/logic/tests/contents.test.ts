import { expect, test } from 'vitest';
import main from '../main';
import english from '../text/en.json' with { type: 'json' };

const blocks = main.blocks ?? [];

test('every mouth of a block with two or more mouths has an English label', () => {
  for (const block of blocks) {
    const mouths = 'mouths' in block ? (block.mouths ?? []) : [];
    if (mouths.length < 2) continue;
    for (const mouth of mouths) expect(english).toHaveProperty([block.name, 'mouths', mouth]);
  }
});

test('logic sends logic.printed, logic.passStarted and logic.loopEnded and reports the broadcast trigger', () => {
  expect(main.messages).toEqual(['printed', 'passStarted', 'loopEnded']);
  expect(main.triggers).toEqual([{ name: 'broadcast' }]);
});
