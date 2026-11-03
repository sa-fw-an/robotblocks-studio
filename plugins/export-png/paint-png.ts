import type { HeadlessRender } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';

// One pixel per stage unit: the stage is 1200 by 900 stage units (11 §5.2).
const PICTURE_WIDTH = 1200;
const PICTURE_HEIGHT = 900;

/** Paints what the stage shows at the end of a render, with the stage's own painter, and gives it back as a PNG file. */
export async function paintPng(stage: StagePictureService, render: HeadlessRender): Promise<Blob> {
  const canvas = new OffscreenCanvas(PICTURE_WIDTH, PICTURE_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  const size = { width: PICTURE_WIDTH, height: PICTURE_HEIGHT };
  await stage.paint(render.bookings, { context, ...size }, render.endTime);
  return canvas.convertToBlob({ type: 'image/png' });
}
