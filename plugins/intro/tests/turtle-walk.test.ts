// @vitest-environment happy-dom
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DRAW_AT, DRAW_SECONDS } from '../film-times';
import { listOutlines } from '../film/logo-drawing';
import { makeWalk, walkAt } from '../film/turtle-walk';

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

test('the turtle draws every part of the logo, one line after another', () => {
  const { lines } = makeWalk();

  expect(lines.map((line) => line.part)).toEqual(['square', 'start', 'play', 'play', 'note']);
  expect(lines.every(({ from, to }, i) => from < to && from >= (lines[i - 1]?.to ?? 0))).toBe(true);
  expect(lines[lines.length - 1]?.to).toBeCloseTo(1);
});

test("the Start block's line and the green block's line never overlap", () => {
  const [, start, play] = listOutlines(new THREE.Vector3());
  const lineWidth = 0.26;
  const gaps = (play?.points ?? []).map((point) =>
    Math.min(...(start?.points ?? []).map((other) => other.distanceTo(point))),
  );

  expect(Math.min(...gaps)).toBeGreaterThan(lineWidth);
});
