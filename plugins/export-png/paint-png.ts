import type { Booking } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';

// One pixel per stage unit: the stage is 1200 by 900 stage units (11 §5.2).
const PICTURE_WIDTH = 1200;
const PICTURE_HEIGHT = 900;

/** Paints what the stage shows after a render's bookings, with the stage's own painter, and gives it back as a PNG file. */
export async function paintPng(
  stage: StagePictureService,
  bookings: readonly Booking[],
): Promise<Blob> {
  const canvas = new OffscreenCanvas(PICTURE_WIDTH, PICTURE_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  await stage.paint(bookings, { context, width: PICTURE_WIDTH, height: PICTURE_HEIGHT });
  return canvas.convertToBlob({ type: 'image/png' });
}
