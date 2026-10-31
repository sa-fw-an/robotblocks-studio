// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showLiveScore } from './show-live-score';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function moved(runTime: number, changes: PlainObject): SentMessage {
  const data = {
    thread: 1,
    block: 't1',
    kind: 'forward',
    amount: 100,
    from: { x: 0, y: 0, heading: 0 },
    to: { x: 0, y: 100, heading: 0 },
    isPenDown: true,
  };
  return { name: 'turtle.moved', data: { ...data, ...changes }, runTime };
}

function poseTransforms(): (string | null)[] {
  return [...document.querySelectorAll('.live-score-pose')].map((pose) =>
    pose.getAttribute('transform'),
  );
}

test('each move has a turtle pose under it, facing the heading the move left it with', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    moved(0, {}),
    moved(1, { kind: 'right', amount: 90, to: { x: 0, y: 100, heading: 90 } }),
  );

  const transforms = poseTransforms();
  expect(transforms).toHaveLength(2);
  expect(transforms[0]).toContain('rotate(0)');
  expect(transforms[1]).toContain('rotate(90)');
});

test('grace moves get small poses', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(moved(0, {}), moved(0, { kind: 'left', amount: 45 }));

  expect(poseTransforms().every((transform) => transform?.includes('scale(0.6)'))).toBe(true);
});

test('the floor plan in the name cell shows the whole path, pen-up moves dotted', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    moved(0, {}),
    moved(1, {
      isPenDown: false,
      from: { x: 0, y: 100, heading: 0 },
      to: { x: 50, y: 100, heading: 0 },
    }),
  );

  const lines = document.querySelectorAll('.live-score-floor-plan .live-score-path-line');
  expect(lines).toHaveLength(2);
  expect(lines[1]?.getAttribute('class')).toContain('is-pen-up');
});
