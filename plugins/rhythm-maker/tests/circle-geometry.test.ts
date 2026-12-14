import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { pieceTurns, pointAt, ringOf } from '../circle-geometry';
import type { Ruler } from '../rulers';

const RULER: Ruler = {
  sound: 'drums.snare',
  cells: [
    { value: makeFraction(1, 2), isRest: false },
    { value: makeFraction(1, 4), isRest: true },
    { value: makeFraction(1, 4), isRest: false },
  ],
};

test('each piece takes its share of the ring, so the pieces go once round', () => {
  expect(pieceTurns(RULER)).toEqual([
    { from: 0, to: 0.5 },
    { from: 0.5, to: 0.75 },
    { from: 0.75, to: 1 },
  ]);
});

test('a ruler longer than a whole note still goes once round', () => {
  const long: Ruler = {
    sound: 'drums.kick',
    cells: [{ value: makeFraction(2, 1), isRest: false }],
  };

  expect(pieceTurns(long)).toEqual([{ from: 0, to: 1 }]);
});

test('the first ruler is the innermost ring, and the rings do not overlap', () => {
  const inner = ringOf(0, 2, 300);
  const outer = ringOf(1, 2, 300);

  expect(inner.inner).toBe(30);
  expect(outer.inner).toBeGreaterThan(inner.outer);
  expect(outer.outer).toBeCloseTo(141);
});

test('turns start at the top and go clockwise: a quarter turn is on the right', () => {
  const ring = ringOf(0, 1, 300);

  const top = pointAt(ring, 100, 0);
  const right = pointAt(ring, 100, 0.25);

  expect([top.x, top.y]).toEqual([expect.closeTo(150), expect.closeTo(50)]);
  expect([right.x, right.y]).toEqual([expect.closeTo(250), expect.closeTo(150)]);
});
