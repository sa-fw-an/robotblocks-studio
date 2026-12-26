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

test('a pose turns as one shape, as each part with a turn of its own slows a long score down', async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(moved(0, {}));

  expect(document.querySelectorAll('.live-score-pose')).toHaveLength(1);
  expect(document.querySelectorAll('.live-score-pose [transform]')).toHaveLength(0);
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

test("the floor plan sits left of the turtle clef's lines in the name cell, never over them", async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(moved(0, {}));

  const plan = document.querySelector<HTMLElement>('.live-score-floor-plan');
  const planRight =
    parseFloat(plan?.style.left ?? '') +
    Number(plan?.querySelector('svg')?.getAttribute('width') ?? NaN);
  const nameLines = [...document.querySelectorAll('[data-staff="turtle"] .live-score-clef line')];
  expect(nameLines).toHaveLength(5);
  expect(nameLines.every((line) => Number(line.getAttribute('x1')) > planRight)).toBe(true);
});

test("each turtle clef line's name sits level with its own line", async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(moved(0, {}));

  const clef = '[data-staff="turtle"] .live-score-clef';
  const lineYs = [...document.querySelectorAll(`${clef} line`)].map((line) =>
    line.getAttribute('y1'),
  );
  const names = [...document.querySelectorAll(`${clef} .live-score-line-name`)];
  expect(names.map((name) => name.getAttribute('y'))).toEqual(lineYs);
  expect(names.every((name) => name.getAttribute('dominant-baseline') === 'central')).toBe(true);
});

function arrowXs(move: string): number[] {
  const points = document.querySelector(`[data-move="${move}"] .live-score-arrow`);
  const pairs = (points?.getAttribute('points') ?? '').split(' ');
  return pairs.map((pair) => Number(pair.split(',')[0]));
}

test("a right turn's arrow points right of its stem and a left turn's left, not mirrored", async () => {
  const liveScore = await showLiveScore();

  await liveScore.send(
    moved(0, { kind: 'right', amount: 90 }),
    moved(1, { kind: 'left', amount: 90 }),
  );

  expect(Math.min(...arrowXs('right'))).toBeGreaterThan(0);
  expect(Math.max(...arrowXs('left'))).toBeLessThan(0);
});

test("the path strip sits above the turtle clef, one square per bar, its bar's lines in the accent", async () => {
  const liveScore = await showLiveScore();
  const notePlayed = (start: number, wholeNotesPlayed: string): SentMessage => ({
    name: 'music.notePlayed',
    data: {
      thread: 1,
      pitches: [],
      drums: ['drums.snare'],
      start,
      length: 2,
      wholeNotesPlayed,
      noteValue: '1',
      block: 'n1',
    },
    runTime: start,
  });

  await liveScore.send(notePlayed(0, '0'), moved(0, {}), notePlayed(2, '1'));

  const staves = [...document.querySelectorAll('[data-staff]')].map((staff) =>
    staff.getAttribute('data-staff'),
  );
  expect(staves.slice(-2)).toEqual(['path', 'turtle']);
  const squares = document.querySelectorAll('[data-path-bar]');
  expect(squares).toHaveLength(2);
  expect(squares[0]?.querySelectorAll('.live-score-path-line.is-new')).toHaveLength(1);
  expect(squares[1]?.querySelectorAll('.live-score-path-line.is-new')).toHaveLength(0);
});

test('a bar of the path strip draws all the lines before it as one path, however many there are', async () => {
  const liveScore = await showLiveScore();
  const notePlayed = (start: number, wholeNotesPlayed: string): SentMessage => ({
    name: 'music.notePlayed',
    data: { thread: 1, drums: ['drums.snare'], start, length: 2, wholeNotesPlayed, noteValue: '1' },
    runTime: start,
  });

  await liveScore.send(notePlayed(0, '0'), moved(0, {}), moved(1, {}), notePlayed(2, '1'));

  const second = document.querySelector('[data-path-bar="2"]');
  expect(second?.querySelectorAll('.live-score-path-line')).toHaveLength(1);
});
