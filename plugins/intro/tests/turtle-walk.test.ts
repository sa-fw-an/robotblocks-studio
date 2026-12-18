import { expect, test } from 'vitest';
import { DRAW_AT, DRAW_SECONDS } from '../film-times';
import { walkAt } from '../film/turtle-walk';

const FRAME = 1 / 60;

test('the turtle sets off slowly and comes to rest slowly', () => {
  const firstStep = walkAt(DRAW_AT + FRAME) - walkAt(DRAW_AT);
  const middleStep =
    walkAt(DRAW_AT + DRAW_SECONDS / 2 + FRAME) - walkAt(DRAW_AT + DRAW_SECONDS / 2);
  const lastStep = walkAt(DRAW_AT + DRAW_SECONDS) - walkAt(DRAW_AT + DRAW_SECONDS - FRAME);

  expect(firstStep).toBeLessThan(middleStep / 5);
  expect(lastStep).toBeLessThan(middleStep / 5);
});

test('the walk starts at 0, ends at 1 and never goes back', () => {
  const steps = Array.from({ length: DRAW_SECONDS * 60 + 1 }, (_unused, i) =>
    walkAt(DRAW_AT + i * FRAME),
  );

  expect(steps[0]).toBe(0);
  expect(steps[steps.length - 1]).toBeCloseTo(1);
  expect(steps.every((along, i) => i === 0 || along >= (steps[i - 1] ?? 0))).toBe(true);
});
