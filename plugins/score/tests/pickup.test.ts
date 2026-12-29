import { makeFraction } from '@rbs/plugin-api';
import type { ProjectSlotValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { pickupOfStack } from '../pickup';

function pickupOf(length: ProjectSlotValue) {
  const blocks = { p1: { name: 'music.pickup', slots: { length } } };
  return pickupOfStack({ ...EMPTY_PROJECT, blocks }, 'p1');
}

test('a pickup is read however its length is saved: a whole one is a number, any other is text', () => {
  expect(pickupOf('1/4')).toEqual(makeFraction(1, 4));
  expect(pickupOf(1)).toEqual(makeFraction(1, 1));
  expect(pickupOf(1 / 3)).toEqual(makeFraction(1, 3));
});

test('a pickup of 0, one too big for a number, or one a plugged block works out, is none', () => {
  expect(pickupOf(0)).toBeUndefined();
  expect(pickupOf(Infinity)).toBeUndefined();
  expect(pickupOf({ block: 'n1' })).toBeUndefined();
});
