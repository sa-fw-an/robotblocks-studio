import { expect, test } from 'vitest';
import { EVEN_TIMELINE, makeTimeline, timeAt, timeX } from '../timeline';

// How far apart two run times are drawn.
function widthBetween(timeline: ReturnType<typeof makeTimeline>, from: number, to: number) {
  return timeX(timeline, to) - timeX(timeline, from);
}

test('stretches with enough room leave the timeline even', () => {
  const timeline = makeTimeline([{ from: 0, to: 1, pixels: 40 }]);

  for (const seconds of [0, 0.5, 1, 30]) {
    expect(timeX(timeline, seconds)).toBe(timeX(EVEN_TIMELINE, seconds));
  }
});

test('a crowded stretch is widened, and the music around it keeps its spacing', () => {
  const timeline = makeTimeline([{ from: 1, to: 1.1, pixels: 60 }]);

  expect(widthBetween(timeline, 0, 1)).toBeCloseTo(100);
  expect(widthBetween(timeline, 1, 1.1)).toBeCloseTo(60);
  expect(widthBetween(timeline, 1.1, 2.1)).toBeCloseTo(100);
});

test('stretches of several parts that overlap all get their room, and time never runs back', () => {
  const needed = [
    { from: 1, to: 1.2, pixels: 70 },
    { from: 1.1, to: 1.2, pixels: 50 },
    { from: 0.9, to: 1.15, pixels: 90 },
    { from: 1.2, to: 1.3, pixels: 40 },
  ];

  const timeline = makeTimeline(needed);

  for (const { from, to, pixels } of needed) {
    expect(widthBetween(timeline, from, to)).toBeGreaterThanOrEqual(pixels - 1e-9);
  }
  const xs = Array.from({ length: 200 }, (_x, index) => timeX(timeline, index / 100));
  expect(xs).toEqual(xs.toSorted((first, second) => first - second));
});

test('a place on a widened timeline reads back as its run time', () => {
  const timeline = makeTimeline([
    { from: 1, to: 1.1, pixels: 60 },
    { from: 2, to: 2.1, pixels: 80 },
  ]);

  for (const seconds of [0, 1, 1.05, 1.1, 1.7, 2.05, 9]) {
    expect(timeAt(timeline, timeX(timeline, seconds))).toBeCloseTo(seconds);
  }
});
