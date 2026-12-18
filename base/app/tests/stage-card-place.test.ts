import { expect, test } from 'vitest';
import {
  cornerAfterArrow,
  cornerPlace,
  keepInside,
  nearestCorner,
  readStageCardMemory,
  stageCardSetting,
  storedStageCard,
  WORKSPACE_BUTTONS_ROOM,
} from '../src/window/stage-card-place';

// 600 px of room above the workspace buttons.
const AREA = { width: 1000, height: 600 + WORKSPACE_BUTTONS_ROOM };
const SQUARE = { headerHeight: 0, ratio: 1 };

test('a card is never narrower than 240 px', () => {
  expect(keepInside({ x: 0, y: 0, width: 100 }, AREA, SQUARE).width).toBe(240);
});

test('a card is never wider than 60% of the workspace', () => {
  expect(keepInside({ x: 0, y: 0, width: 900 }, AREA, SQUARE).width).toBe(600);
});

test('a card dragged past the edges stays fully inside the workspace', () => {
  expect(keepInside({ x: 900, y: 500, width: 300 }, AREA, SQUARE)).toEqual({
    x: 700,
    y: 300,
    width: 300,
  });
  expect(keepInside({ x: -50, y: -10, width: 300 }, AREA, SQUARE)).toEqual({
    x: 0,
    y: 0,
    width: 300,
  });
});

test('a card dragged down stops above the workspace buttons', () => {
  const shape = { headerHeight: 40, ratio: 2 };

  const place = keepInside({ x: 0, y: 600, width: 300 }, AREA, shape);

  expect(place.y + shape.headerHeight + place.width / shape.ratio).toBe(600);
});

test('on a short workspace the card gets narrower, so it still fits above the buttons', () => {
  const short = { width: 1000, height: 200 + WORKSPACE_BUTTONS_ROOM };

  expect(keepInside({ x: 0, y: 0, width: 300 }, short, SQUARE)).toEqual({ x: 0, y: 0, width: 200 });
});

test('the card is remembered per layout size, as a user setting', () => {
  expect(stageCardSetting('desktop')).toBe('app.stageCard.desktop');
  expect(stageCardSetting('tablet')).toBe('app.stageCard.tablet');
  expect(stageCardSetting('phone')).toBe('app.stageCard.phone');
});

test('stored memory reads back the same', () => {
  const memory = { mode: 'minimized' as const, corner: 'bottom-left' as const, width: 300 };

  expect(readStageCardMemory(storedStageCard(memory))).toEqual(memory);
});

test('a stage hidden by an older version comes back minimized, keeping its width', () => {
  const old = { mode: 'hidden', place: { x: 10, y: 20, width: 300 } };

  expect(readStageCardMemory(old)).toEqual({ mode: 'minimized', width: 300 });
});

test('broken stored memory falls back to a window in its first corner', () => {
  expect(readStageCardMemory('nonsense')).toEqual({ mode: 'card' });
  expect(readStageCardMemory({ mode: 'giant', corner: 'middle' })).toEqual({ mode: 'card' });
});

test('a window let go snaps to the corner whose quarter holds its middle', () => {
  const size = { width: 300, height: 200 };

  expect(nearestCorner({ x: 0, y: 0, ...size }, AREA)).toBe('top-left');
  expect(nearestCorner({ x: 600, y: 10, ...size }, AREA)).toBe('top-right');
  expect(nearestCorner({ x: 100, y: 250, ...size }, AREA)).toBe('bottom-left');
  expect(nearestCorner({ x: 650, y: 380, ...size }, AREA)).toBe('bottom-right');
});

test('arrow keys move the window to the next corner, keeping the other half', () => {
  expect(cornerAfterArrow('top-right', { x: -1, y: 0 })).toBe('top-left');
  expect(cornerAfterArrow('top-right', { x: 0, y: 1 })).toBe('bottom-right');
  expect(cornerAfterArrow('bottom-left', { x: 0, y: 1 })).toBe('bottom-left');
});

test('in a bottom corner the window keeps clear of the workspace buttons', () => {
  expect(cornerPlace('bottom-left')).toEqual({
    top: 'auto',
    bottom: WORKSPACE_BUTTONS_ROOM,
    left: 16,
    right: 'auto',
  });
  expect(cornerPlace('top-right')).toEqual({ top: 16, bottom: 'auto', left: 'auto', right: 16 });
});
