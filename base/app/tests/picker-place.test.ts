import { expect, test } from 'vitest';
import { placePicker } from '../src/pickers/picker-place';

const WINDOW = { width: 1000, height: 800 };
const PICKER = { width: 300, height: 200 };

test('the picker opens just below its slot', () => {
  const slot = { left: 100, top: 100, width: 40, height: 30 };
  expect(placePicker(slot, PICKER, WINDOW, false)).toEqual({ left: 100, top: 138 });
});

test('the picker opens above a slot near the bottom of the window', () => {
  const slot = { left: 100, top: 700, width: 40, height: 30 };
  expect(placePicker(slot, PICKER, WINDOW, false)).toEqual({ left: 100, top: 492 });
});

test('the picker never goes off the right edge of the window', () => {
  const slot = { left: 950, top: 100, width: 40, height: 30 };
  expect(placePicker(slot, PICKER, WINDOW, false).left).toBe(692);
});

test('without a slot box the picker opens in the middle of the window', () => {
  expect(placePicker(undefined, PICKER, WINDOW, false)).toEqual({ left: 350, top: 300 });
});

test('right to left, the picker lines up with the right edge of its slot', () => {
  const slot = { left: 600, top: 100, width: 40, height: 30 };
  expect(placePicker(slot, PICKER, WINDOW, true)).toEqual({ left: 340, top: 138 });
});
