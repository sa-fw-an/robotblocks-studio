import { expect, test } from 'vitest';
import { followScrollLeft } from '../follow-scroll';

// The opening window: 292 pixels of timeline in view, the score drawn at 125%.
const IN_VIEW = 292;
const ZOOM = 1.25;

test('a short score stays scrolled to its start when the playhead reaches its end', () => {
  expect(followScrollLeft(200, 200, IN_VIEW, ZOOM)).toBe(0);
});

test('in a long score the playhead stays three quarters across the view', () => {
  const scroll = followScrollLeft(1000, 1100, IN_VIEW, ZOOM);

  expect(1000 * ZOOM - scroll).toBe(IN_VIEW * 0.75);
});

test('near the end of a long score the view stops where the music ends', () => {
  const scroll = followScrollLeft(1000, 1000, IN_VIEW, ZOOM);

  expect(1000 * ZOOM - scroll).toBeGreaterThan(IN_VIEW * 0.75);
  expect(1000 * ZOOM - scroll).toBeLessThan(IN_VIEW);
});

test('in a long rest after the last note the playhead stays in view', () => {
  const scroll = followScrollLeft(2000, 1000, IN_VIEW, ZOOM);

  expect(2000 * ZOOM - scroll).toBeLessThan(IN_VIEW);
});
