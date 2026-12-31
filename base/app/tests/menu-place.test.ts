import { expect, test } from 'vitest';
import { placeMenu } from '../src/editor/menu-place';

const WINDOW = { width: 1000, height: 800 };
const MENU = { width: 200, height: 100 };

test.each([
  ['hangs right and down from its point', { x: 100, y: 50 }, false, { left: 100, top: 50 }],
  ['hangs to the left, right to left', { x: 500, y: 50 }, true, { left: 300, top: 50 }],
  ['opens up and left near the end', { x: 950, y: 780 }, false, { left: 750, top: 680 }],
  ['hangs right near the left edge', { x: 50, y: 50 }, true, { left: 50, top: 50 }],
])('a menu %s', (_where, at, isMirrored, place) => {
  expect(placeMenu(at, MENU, WINDOW, isMirrored)).toEqual(place);
});
