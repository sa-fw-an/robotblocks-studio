import { expect, test } from 'vitest';
import { placeCard } from '../card-place';

const VIEWPORT = { width: 1000, height: 800 };
const CARD = { width: 300, height: 150 };

test('the card goes below a small target, lined up with its starting edge', () => {
  const target = { left: 100, top: 20, right: 160, bottom: 60 };

  expect(placeCard(target, CARD, VIEWPORT, false)).toEqual({ left: 100, top: 72 });
});

test('right to left, the card lines up with the target’s right edge', () => {
  const target = { left: 600, top: 20, right: 900, bottom: 60 };

  expect(placeCard(target, CARD, VIEWPORT, true).left).toBe(600);
});

test('the card goes above a target near the bottom of the page', () => {
  const target = { left: 100, top: 700, right: 160, bottom: 760 };

  expect(placeCard(target, CARD, VIEWPORT, false).top).toBe(538);
});

test('for a target as tall as the page, the card sits inside it near its top', () => {
  const target = { left: 200, top: 50, right: 900, bottom: 790 };

  expect(placeCard(target, CARD, VIEWPORT, false).top).toBe(62);
});

test('the card never leaves the page, keeping a 16 px gutter', () => {
  const target = { left: 950, top: 20, right: 990, bottom: 60 };

  expect(placeCard(target, CARD, VIEWPORT, false).left).toBe(684);
});
