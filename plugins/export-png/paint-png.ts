import type { HeadlessRender } from '@rbs/plugin-api';
import type { StageCanvas, StagePictureService } from '../stage/services';

// One pixel per stage unit: the stage is 1200 by 900 stage units.
const PICTURE_WIDTH = 1200;
const PICTURE_HEIGHT = 900;

// Paints on a canvas of the stage's size and gives back the PNG file.
async function paintToPng(paint: (canvas: StageCanvas) => Promise<void>): Promise<Blob> {
  const canvas = new OffscreenCanvas(PICTURE_WIDTH, PICTURE_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  await paint({ context, width: PICTURE_WIDTH, height: PICTURE_HEIGHT });
  return canvas.convertToBlob({ type: 'image/png' });
}

/** Paints what the stage shows at the end of a render, with the stage's own painter, and gives it back as a PNG file. */
export function paintPng(stage: StagePictureService, render: HeadlessRender): Promise<Blob> {
  return paintToPng((canvas) => stage.paint(render.bookings, canvas, render.endTime));
}

/** Paints what the stage shows on screen now, with the stage's own painter, and gives it back as a PNG file. */
export function paintPngNow(stage: StagePictureService): Promise<Blob> {
  return paintToPng((canvas) => stage.paintNow(canvas));
}
