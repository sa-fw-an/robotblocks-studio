import { expect, test } from 'vitest';
import { fitsSlotValue } from '../src/index';

test('a number slot takes a number but not text', () => {
  const slot = { type: 'number', default: 1 } as const;

  expect([fitsSlotValue(slot, 4, true), fitsSlotValue(slot, 'four', true)]).toEqual([true, false]);
});

test('a dropdown takes only one of its options', () => {
  const slot = { type: 'dropdown', default: 'on', options: ['on', 'off'] } as const;

  expect([fitsSlotValue(slot, 'off', true), fitsSlotValue(slot, 'up', true)]).toEqual([
    true,
    false,
  ]);
});

test('an empty slot fits only when the slot can be empty', () => {
  const slot = { type: 'text', default: '' } as const;

  expect([fitsSlotValue(slot, null, true), fitsSlotValue(slot, null, false)]).toEqual([
    true,
    false,
  ]);
});

test('a plugged block fits any slot, and a file slot takes a saved file', () => {
  const number = { type: 'number', default: 1 } as const;
  const file = { type: 'file', default: { asset: '' } } as const;

  expect([
    fitsSlotValue(number, { block: 'b1' }, true),
    fitsSlotValue(file, { asset: 'a1' }, true),
    fitsSlotValue(file, 'a1', true),
  ]).toEqual([true, true, false]);
});
