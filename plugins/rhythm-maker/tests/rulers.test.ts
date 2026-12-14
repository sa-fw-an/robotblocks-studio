import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { canSplit, cellStarts, joinWithNext, splitByTaps, splitCell, toggleRest } from '../rulers';
import type { Ruler } from '../rulers';

const WHOLE: Ruler = {
  sound: 'drums.snare',
  cells: [{ value: makeFraction(1, 1), isRest: false }],
};

function values(ruler: Ruler): Fraction[] {
  return ruler.cells.map((cell) => cell.value);
}

test('clicking a whole-note ruler in Split mode cuts it into two 1/2 pieces', () => {
  expect(values(splitCell(WHOLE, 0, 2))).toEqual([makeFraction(1, 2), makeFraction(1, 2)]);
});

test('splitting in 3 makes a triplet, and pieces shorter than 1/256 are refused', () => {
  expect(values(splitCell(WHOLE, 0, 3))).toEqual(Array(3).fill(makeFraction(1, 3)));
  const short: Ruler = {
    sound: 'drums.kick',
    cells: [{ value: makeFraction(1, 128), isRest: false }],
  };
  expect(canSplit(short, 0, 2)).toBe(true);
  expect(splitCell(short, 0, 4)).toBe(short);
});

test('Rest makes a piece silent, and a second click makes it sound again', () => {
  const rested = toggleRest(splitCell(WHOLE, 0, 2), 1);
  expect(rested.cells.map((cell) => cell.isRest)).toEqual([false, true]);
  expect(toggleRest(rested, 1).cells[1]?.isRest).toBe(false);
});

test('Join ties a piece to the next one, keeping the first one as a rest or a sound', () => {
  const quarters = splitCell(splitCell(WHOLE, 0, 2), 0, 2);
  const joined = joinWithNext(toggleRest(quarters, 0), 0);
  expect(joined.cells).toEqual([
    { value: makeFraction(1, 2), isRest: true },
    { value: makeFraction(1, 2), isRest: false },
  ]);
  expect(joinWithNext(joined, 1)).toBe(joined);
});

test('tapping splits a piece where the taps fell, rounded to 1/16 notes, and the last piece fills the rest', () => {
  const tapped = splitByTaps(WHOLE, 0, [0.26, 0.49]);
  expect(values(tapped)).toEqual([makeFraction(1, 4), makeFraction(1, 4), makeFraction(1, 2)]);
});

// A tap on the downbeat only marks where the piece already starts, so it must not make a sliver.
test('a tap right at the start is ignored, and taps past the end are dropped', () => {
  const tapped = splitByTaps(WHOLE, 0, [0.001, 0.75, 1.2]);
  expect(values(tapped)).toEqual([makeFraction(3, 4), makeFraction(1, 4)]);
});

test('a second tap that rounds onto the first one is ignored', () => {
  const tapped = splitByTaps(WHOLE, 0, [0.5, 0.51]);
  expect(values(tapped)).toEqual([makeFraction(1, 2), makeFraction(1, 2)]);
});

test('each tap lands on the 1/16 note nearest to it, so steady taps a little off the beat do not drift', () => {
  const tapped = splitByTaps(WHOLE, 0, [0.3, 0.6, 0.9]);
  expect(cellStarts(tapped).slice(1, 4)).toEqual([
    makeFraction(5, 16),
    makeFraction(5, 8),
    makeFraction(7, 8),
  ]);
});

test('each piece starts where the one before ends', () => {
  const ruler = splitCell(splitCell(WHOLE, 0, 2), 1, 2);
  expect(cellStarts(ruler)).toEqual([
    makeFraction(0, 1),
    makeFraction(1, 2),
    makeFraction(3, 4),
    makeFraction(1, 1),
  ]);
});
