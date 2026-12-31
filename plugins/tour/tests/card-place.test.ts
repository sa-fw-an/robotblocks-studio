import { expect, test } from 'vitest';
import { placeCard } from '../card-place';

const VIEWPORT = { width: 1000, height: 800 };
const CARD = { width: 300, height: 150 };

test.each([
  ['below a small target, at its left edge', [100, 20, 160, 60], false, { left: 100, top: 72 }],
  ['at its right edge, right to left', [600, 20, 900, 60], true, { left: 600, top: 72 }],
  ['above one near the bottom', [100, 700, 160, 760], false, { left: 100, top: 538 }],
  ['inside one as tall as the page', [200, 50, 900, 790], false, { left: 200, top: 62 }],
  ['16 px from the page edge', [950, 20, 990, 60], false, { left: 684, top: 72 }],
])('the card goes %s', (_where, edges, isRightToLeft, place) => {
  const [left = 0, top = 0, right = 0, bottom = 0] = edges;
  expect(placeCard({ left, top, right, bottom }, CARD, VIEWPORT, isRightToLeft)).toEqual(place);
});
