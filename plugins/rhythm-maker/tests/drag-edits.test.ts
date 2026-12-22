import { fractionToText, makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { dragRuler, moveEnd } from '../drag-edits';
import type { Ruler } from '../rulers';

const FOUR_QUARTERS: Ruler = {
  sound: 'drums.snare',
  cells: Array.from({ length: 4 }, () => ({ value: makeFraction(1, 4), isRest: false })),
};

function values(ruler: Ruler): string[] {
  return ruler.cells.map((cell) => fractionToText(cell.value));
}

test('moving a piece’s end takes the length from the next piece, or gives it back', () => {
  expect(values(moveEnd(FOUR_QUARTERS, 0, 1, 16))).toEqual(['5/16', '3/16', '1/4', '1/4']);
  expect(values(moveEnd(FOUR_QUARTERS, 0, -1, 16))).toEqual(['3/16', '5/16', '1/4', '1/4']);
});

test('an end moved over the whole next piece joins them, and a piece never loses all its length', () => {
  expect(values(moveEnd(FOUR_QUARTERS, 0, 4, 16))).toEqual(['1/2', '1/4', '1/4']);
  expect(moveEnd(FOUR_QUARTERS, 0, -4, 16)).toBe(FOUR_QUARTERS);
});

test('moving the last piece’s end makes the ruler longer or shorter', () => {
  expect(values(moveEnd(FOUR_QUARTERS, 3, 1, 8))).toEqual(['1/4', '1/4', '1/4', '3/8']);
});

test('a resizing drag lands on the smallest length, and far back leaves the shortest piece', () => {
  const drag = { piece: 0, overPiece: 0, pixels: 20, wholeNotes: 0.07 };

  expect(values(dragRuler(FOUR_QUARTERS, 'resize', drag, 16))[0]).toBe('5/16');
  const farBack = { ...drag, wholeNotes: -3 };
  expect(values(dragRuler(FOUR_QUARTERS, 'resize', farBack, 16))[0]).toBe('1/16');
});

test('a joining drag joins every piece from where it began to where it is, either way', () => {
  const drag = { piece: 0, overPiece: 2, pixels: 200, wholeNotes: 0.5 };

  expect(values(dragRuler(FOUR_QUARTERS, 'join', drag, 16))).toEqual(['3/4', '1/4']);
  const back = { ...drag, piece: 3, overPiece: 1 };
  expect(values(dragRuler(FOUR_QUARTERS, 'join', back, 16))).toEqual(['1/4', '3/4']);
});

test('a splitting drag makes more parts the further it goes, never shorter than 1/256', () => {
  const drag = { piece: 0, overPiece: 0, pixels: 40, wholeNotes: 0.1 };

  expect(values(dragRuler(FOUR_QUARTERS, 'split', drag, 16)).slice(0, 4)).toEqual([
    '1/12',
    '1/12',
    '1/12',
    '1/4',
  ]);
  const far = { ...drag, pixels: 5000 };
  expect(dragRuler(FOUR_QUARTERS, 'split', far, 16).cells).toHaveLength(64 + 3);
});
