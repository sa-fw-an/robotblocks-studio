import { expect, test } from 'vitest';
import { envelopePoints } from '../tools/envelope-picture';

test('the envelope picture rises to the top, falls to the sustain level, holds it, then ends at the bottom', () => {
  const points = envelopePoints({ attack: 0.1, decay: 0.1, sustain: 0.5, release: 0.4 })
    .split(' ')
    .map((point) => point.split(',').map(Number));

  expect(points.map(([, y]) => y)).toEqual([60, 4, 32, 32, 60]);
  expect(points[4]?.[0]).toBe(236);
});
