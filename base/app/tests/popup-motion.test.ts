import { expect, test } from 'vitest';
import { growOrigin } from '../src/popup-motion';

const POPUP = { left: 100, top: 200, width: 200, height: 100 };

test('a popup grows from the point that opened it, or from its nearest edge', () => {
  expect(growOrigin({ x: 150, y: 225 }, POPUP)).toBe('25% 25%');
  expect(growOrigin({ x: 200, y: 180 }, POPUP)).toBe('50% 0%');
  expect(growOrigin({ x: 400, y: 320 }, POPUP)).toBe('100% 100%');
});
