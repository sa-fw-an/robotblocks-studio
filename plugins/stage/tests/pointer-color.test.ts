// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { colorToRgb } from '../color-formula';
import { watchPointer } from '../pointer-watch';
import type { PixelCanvas } from '../pointer-watch';
import type { StagePointerService } from '../services';
import { findPointer } from '../stage-pointer';
import { startStageWorld } from './stage-world';

// A canvas of 1200 by 900 pixels, one per stage unit, that is this one colour everywhere.
function canvasOf(red: number, green: number, blue: number, alpha: number): PixelCanvas {
  const data = new Uint8ClampedArray([red, green, blue, alpha]);
  return {
    width: 1200,
    height: 900,
    getContext: () => ({ getImageData: () => ({ data, width: 1, height: 1, colorSpace: 'srgb' }) }),
  };
}

const BACKGROUND = { hue: 0, shade: 10, grey: 50 };

// A stage on screen with this background, a clear drawing and this backdrop canvas.
async function watchStage(backdrop: PixelCanvas) {
  const world = await startStageWorld();
  world.service.setBackground(0, BACKGROUND);
  world.showBooked();
  watchPointer({
    holder: document.createElement('div'),
    drawing: canvasOf(0, 0, 0, 0),
    backdrop,
    picture: world.stage.picture,
    pointer: findPointer(world.api),
  });
  return world.api.services.get<StagePointerService>('stage.pointer');
}

test('over a blank stage on screen, the colour is the background exactly', async () => {
  const { red, green, blue } = colorToRgb(BACKGROUND);
  const pointer = await watchStage(canvasOf(red, green, blue, 255));

  expect(pointer.colorAt({ x: 5, y: 5 })).toEqual(BACKGROUND);
});

test('over a white grid line, the colour is the line’s, not the background', async () => {
  const pointer = await watchStage(canvasOf(255, 255, 255, 255));

  expect(pointer.colorAt({ x: 5, y: 5 }).shade).toBe(100);
});
