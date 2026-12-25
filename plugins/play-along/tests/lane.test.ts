import { expect, test } from 'vitest';
import { laneView, secondsSeen, seenTimes, topOf } from '../lane';
import { noteAt } from './make-song';

// One note after another, this many seconds apart.
function notesApart(gap: number) {
  return Array.from({ length: 10 }, (_note, index) => noteAt(index * gap, 48));
}

test('quick music shows fewer seconds than slow music, within bounds', () => {
  expect(secondsSeen(notesApart(0.02))).toBe(1.5);
  expect(secondsSeen(notesApart(0.4))).toBeCloseTo(3.2);
  expect(secondsSeen(notesApart(3))).toBe(5);
  expect(secondsSeen([])).toBe(5);
});

test('a note is on the line at its own time, and comes down to it', () => {
  const before = laneView(200, 4, 9, false);
  const onTime = laneView(200, 4, 10, false);

  expect(topOf(onTime, 10)).toBe(onTime.lineTop);
  expect(topOf(before, 10)).toBeLessThan(before.lineTop);
});

test('with less motion the notes stand still, the line climbs, and there is always more to read ahead', () => {
  const first = laneView(200, 4, 10, true);
  const next = laneView(200, 4, 10.5, true);
  expect(topOf(next, 11)).toBe(topOf(first, 11));
  expect(topOf(next, 10.5)).toBeLessThan(topOf(first, 10));

  for (let songTime = 0; songTime < 20; songTime += 0.1) {
    expect(seenTimes(laneView(200, 4, songTime, true)).to - songTime).toBeGreaterThan(1.5);
  }
});
