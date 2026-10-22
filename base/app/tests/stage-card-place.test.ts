import { expect, test } from 'vitest';
import {
  keepInside,
  readStageCardMemory,
  stageCardSetting,
  storedStageCard,
} from '../src/window/stage-card-place';

const AREA = { width: 1000, height: 600 };
const SQUARE = (width: number) => width;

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

test('the card is remembered per layout size, as a user setting', () => {
  expect(stageCardSetting('desktop')).toBe('app.stageCard.desktop');
  expect(stageCardSetting('tablet')).toBe('app.stageCard.tablet');
  expect(stageCardSetting('phone')).toBe('app.stageCard.phone');
});

test('stored memory reads back the same', () => {
  const memory = { mode: 'hidden' as const, place: { x: 10, y: 20, width: 300 } };

  expect(readStageCardMemory(storedStageCard(memory))).toEqual(memory);
});

test('broken stored memory falls back to a card in its starting place', () => {
  expect(readStageCardMemory('nonsense')).toEqual({ mode: 'card' });
  expect(readStageCardMemory({ mode: 'giant', place: { x: 'left' } })).toEqual({ mode: 'card' });
});
