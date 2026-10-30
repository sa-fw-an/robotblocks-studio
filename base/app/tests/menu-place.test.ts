import { expect, test } from 'vitest';
import { placeMenu } from '../src/editor/menu-place';

const WINDOW = { width: 1000, height: 800 };
const MENU = { width: 200, height: 100 };

test('a menu hangs right and down from the point it opens at', () => {
  expect(placeMenu({ x: 100, y: 50 }, MENU, WINDOW, false)).toEqual({ left: 100, top: 50 });
});

test('right to left, a menu hangs to the left of the point', () => {
  expect(placeMenu({ x: 500, y: 50 }, MENU, WINDOW, true)).toEqual({ left: 300, top: 50 });
});

test('near the bottom right corner, a menu opens up and to the left, so it stays on screen', () => {
  expect(placeMenu({ x: 950, y: 780 }, MENU, WINDOW, false)).toEqual({ left: 750, top: 680 });
});

test('right to left near the left edge, a menu hangs right instead', () => {
  expect(placeMenu({ x: 50, y: 50 }, MENU, WINDOW, true)).toEqual({ left: 50, top: 50 });
});
