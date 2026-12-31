// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { DRAW_AT, DRAW_SECONDS } from '../film-times';
import { makeWalk, walkAt } from '../film/turtle-walk';

const FRAME = 1 / 60;

test('the walk starts at 0, ends at 1 and never goes back', () => {
  const steps = Array.from({ length: DRAW_SECONDS * 60 + 1 }, (_unused, i) =>
    walkAt(DRAW_AT + i * FRAME),
  );

  expect(steps[0]).toBe(0);
  expect(steps[steps.length - 1]).toBeCloseTo(1);
  expect(steps.every((along, i) => i === 0 || along >= (steps[i - 1] ?? 0))).toBe(true);
});

test('the turtle draws every part of the logo, one line after another', () => {
  const { lines } = makeWalk();

  expect(lines.map((line) => line.part)).toEqual(['square', 'start', 'play', 'play', 'note']);
  expect(lines.every(({ from, to }, i) => from < to && from >= (lines[i - 1]?.to ?? 0))).toBe(true);
  expect(lines[lines.length - 1]?.to).toBeCloseTo(1);
});
