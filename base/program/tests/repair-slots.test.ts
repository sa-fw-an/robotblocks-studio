import { expect, test } from 'vitest';
import { defineBlock } from '@rbs/plugin-api';
import type { SlotDefinition } from '@rbs/plugin-api';
import { fitsBlockSlot } from '../src/repair-slots';

test('a slot that takes anything still holds one value, never a list', () => {
  const words: SlotDefinition = { type: 'anything', default: 'hello' };
  const say = defineBlock({ name: 'say', palette: 'test', shape: 'command', slots: { words } });

  expect(fitsBlockSlot(say, words, 5)).toBe(true);
  expect(fitsBlockSlot(say, words, [5])).toBe(false);
});
