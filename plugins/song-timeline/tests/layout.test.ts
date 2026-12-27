import { expect, test } from 'vitest';
import type { PlayedBar } from '../../music/services';
import { scrollStep } from '../drag-scroll';
import { barsOf, endOfSong, gapAt, layOutRows, rulerMarks } from '../layout';
import type { Box, Row } from '../read-rows';
import type { Length } from '../song-times';
import { readableZoom, zoomBy, zoomToFit } from '../zoom';

const BARS: PlayedBar[] = Array.from({ length: 200 }, (_bar, index) => ({
  ...{ number: index + 1, at: index * 2, seconds: 2, beats: 4 },
}));

function box(name: string, length: Length | undefined, times = 1): Box {
  return {
    id: name,
    blocks: [name],
    parts: [name],
    times,
    repeat: undefined,
    isLast: false,
    length,
  };
}

function rowOf(...boxes: Box[]): Row {
  const chain = boxes.map(({ id }) => id);
  return { start: 's', mouth: { block: 's', mouth: 'do' }, boxes, chain, settings: [], end: 9 };
}

test('boxes stand one after another, each as wide as it lasts', () => {
  const [spans = []] = layOutRows([rowOf(box('a', 4), box('b', 2), box('c', 6))], BARS);

  expect(spans.map(({ at, seconds }) => [at, seconds])).toEqual([
    [0, 4],
    [4, 2],
    [6, 6],
  ]);
  expect(endOfSong([spans])).toBe(12);
});

test('a part nobody has timed yet is as long as the same part elsewhere, for each time it plays', () => {
  const [spans = []] = layOutRows([rowOf(box('a', 8, 4), box('A', undefined, 3))], BARS);

  expect(spans[1]).toMatchObject({ seconds: 6, isGuess: false });
});

test('a box that never ends or was never reached has a guessed width, and no bars', () => {
  const [spans = []] = layOutRows([rowOf(box('a', 'cut'), box('b', undefined))], BARS);

  expect(spans.map(({ isGuess, seconds }) => [isGuess, seconds])).toEqual([
    [true, 8],
    [true, 8],
  ]);
  expect(spans[0] && barsOf(BARS, spans[0])).toBeUndefined();
});

test('a box that ends as a bar ends does not reach into the next bar', () => {
  const span = { box: box('a', 4), at: 2, seconds: 4.0000001, isGuess: false };

  expect(barsOf(BARS, span)).toEqual({ first: 2, last: 3 });
});

test('the nearest gap is before the first box whose middle is past the pointer', () => {
  const [spans = []] = layOutRows([rowOf(box('a', 4), box('b', 4))], BARS);

  expect([-5, 1.9, 2.1, 6.1, 99].map((seconds) => gapAt(spans, seconds))).toEqual([0, 0, 1, 2, 2]);
});

test('the ruler leaves out numbers that have no room, and counts seconds without bars', () => {
  const marks = rulerMarks(BARS, 400, 2);

  expect(marks.slice(0, 2).map(({ label }) => label)).toEqual(['1', '17']);
  expect(rulerMarks([], 3, 100).map(({ label }) => label)).toEqual(['0 s', '1 s', '2 s']);
});

test('at the readable zoom half the boxes are wide enough for a name', () => {
  expect(readableZoom([2, 4, 90])).toBe(22.5);
  expect(readableZoom([0.01, 0.01, 90])).toBe(160);
});

test('zooming out ends at the whole song', () => {
  expect(zoomBy(3, -5, zoomToFit(800, 400))).toBe(2);
});

test('a drag scrolls near an edge only, at the same speed past it', () => {
  const view = { left: 0, right: 400 };

  expect([200, 400, 900, -50].map((x) => scrollStep(view, x))).toEqual([0, 12, 12, -12]);
});
