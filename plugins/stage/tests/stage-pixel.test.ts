import { expect, test } from 'vitest';
import { readStagePixel } from '../pointer-watch';
import type { PixelCanvas } from '../pointer-watch';

// A canvas of 1200 by 900 pixels, one per stage unit, that is this one colour everywhere.
function canvasOf(red: number, alpha: number): PixelCanvas {
  const data = new Uint8ClampedArray([red, 0, 0, alpha]);
  return {
    width: 1200,
    height: 900,
    getContext: () => ({ getImageData: () => ({ data, width: 1, height: 1, colorSpace: 'srgb' }) }),
  };
}

const MIDDLE = { x: 0, y: 0 };
// The screen's background, which no test canvas here matches unless it says so.
const SCREEN_BLACK = { hue: 0, shade: 0, grey: 0 };
const screenBackground = () => SCREEN_BLACK;

test('where something is drawn, the pixel is the drawing’s', () => {
  const layers = { drawing: canvasOf(200, 255), backdrop: canvasOf(10, 255), screenBackground };

  expect(readStagePixel(layers, MIDDLE, { x: 5, y: 5 }).red).toBe(200);
});

test('where the drawing is clear, the pixel is the backdrop’s, so grid lines are read too', () => {
  const layers = { drawing: canvasOf(0, 0), backdrop: canvasOf(10, 255), screenBackground };

  expect(readStagePixel(layers, MIDDLE, { x: 5, y: 5 })).toEqual({
    red: 10,
    green: 0,
    blue: 0,
    alpha: 255,
  });
});

test("where the backdrop shows only the screen's background, the pixel is clear, so the project's is read", () => {
  const layers = { drawing: canvasOf(0, 0), backdrop: canvasOf(0, 255), screenBackground };

  expect(readStagePixel(layers, MIDDLE, { x: 5, y: 5 }).alpha).toBe(0);
});
