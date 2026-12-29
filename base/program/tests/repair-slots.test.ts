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

test("a number too big to hold, as JSON reads 1e999, fits no slot, not even inside a plugin's own value", () => {
  const place: SlotDefinition = { type: 'test.place', default: { name: 'home', row: 1 } };
  const go = defineBlock({ name: 'go', palette: 'test', shape: 'command', slots: { place } });

  expect(fitsBlockSlot(go, place, JSON.parse('1e999') as number)).toBe(false);
  expect(fitsBlockSlot(go, place, { name: 'home', row: -Infinity })).toBe(false);
  expect(fitsBlockSlot(go, place, { name: 'home', rooms: [{ row: Infinity }] })).toBe(false);
  expect(fitsBlockSlot(go, place, { name: 'home', row: 4 })).toBe(true);
});
