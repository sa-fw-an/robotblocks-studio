import { expect, test } from 'vitest';
import { choosePiecesToMove } from '../src/window/toolbar-fit';
import type { ToolbarPieceRoom, ToolbarRoom } from '../src/window/toolbar-fit';

// A toolbar with no gaps, a 100 px title, a 100 px run tray and a 50 px settings button: 250 px that never move.
function toolbar(room: number, changes: Partial<ToolbarRoom> = {}): ToolbarRoom {
  return {
    room,
    baseStart: [100],
    baseEnd: [50],
    run: 100,
    isRunCentered: false,
    sideGap: 0,
    itemGap: 0,
    moreWidth: 40,
    ...changes,
  };
}

const PIECES: ToolbarPieceRoom[] = [
  { fullName: 'sea.boat', order: 400, side: 'start', width: 50 },
  { fullName: 'sea.harbour', order: 700, side: 'end', width: 50 },
  { fullName: 'sea.net', order: 500, side: 'end', width: 50 },
];

test('nothing moves when every piece fits', () => {
  expect(choosePiecesToMove(toolbar(400), PIECES)).toEqual([]);
});

test('the piece with the highest order moves first, whichever side it is on', () => {
  expect(choosePiecesToMove(toolbar(390), PIECES)).toEqual(['sea.harbour']);
});

test('the More button needs room too once a piece has moved', () => {
  // Without harbour the rest take 350 px, but More's 40 px makes 390.
  expect(choosePiecesToMove(toolbar(370), PIECES)).toEqual(['sea.harbour', 'sea.net']);
});

test('every plugin piece moves when even one does not fit, and the base items stay', () => {
  expect(choosePiecesToMove(toolbar(100), PIECES)).toEqual(['sea.harbour', 'sea.net', 'sea.boat']);
});

test('gaps between items and around the run tray count', () => {
  // All shown: 155 px start, 160 px end and the tray with two 10 px gaps make 435 px.
  const withGaps = toolbar(430, { sideGap: 10, itemGap: 5 });

  expect(choosePiecesToMove(withGaps, PIECES)).toEqual(['sea.harbour']);
});

test('with the run tray in the middle, both sides get the room of the fuller one', () => {
  // The start side is 150 px, so the end side gets 150 px too: 400 px in all with the tray.
  const centered = toolbar(390, { isRunCentered: true });

  expect(choosePiecesToMove(centered, PIECES.slice(0, 1))).toEqual(['sea.boat']);
});

test('on an upright phone the run tray has its own row, so its width is left out', () => {
  expect(choosePiecesToMove(toolbar(300, { run: 0 }), PIECES)).toEqual([]);
});
