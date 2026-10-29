import { expect, test } from 'vitest';
import { growOrigin } from '../src/popup-motion';

const POPUP = { left: 100, top: 200, width: 200, height: 100 };

test('a popup grows from the point that opened it, in percent of its own box', () => {
  expect(growOrigin({ x: 150, y: 225 }, POPUP)).toBe('25% 25%');
});

test('a popup opened from a slot above it grows from its top edge, under the slot', () => {
  expect(growOrigin({ x: 200, y: 180 }, POPUP)).toBe('50% 0%');
});

test('a popup opened from a point past its end grows from that end', () => {
  expect(growOrigin({ x: 400, y: 320 }, POPUP)).toBe('100% 100%');
});
