import type { Booking, PluginApi } from '@rbs/plugin-api';
import type { StageContext } from './paint-drawing';
import { replayBooking } from './replay-booking';
import type { StageBookings, StageCanvas, StageFilm } from './services';
import { readDefaultBackground } from './settings';
import { loadImages } from './sprite-images';
import { makeStagePainter } from './stage-painter';
import { makePicture } from './stage-picture';

/** A hidden canvas the film paints one layer on, like the stage piece's backdrop, drawing or sprite canvas. */
type Layer = { canvas: OffscreenCanvas; context: StageContext };

function makeLayer(width: number, height: number): Layer {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  return { canvas, context };
}

// The stage records exactly StageBookings under these names (stage-booking.ts).
function spriteImagesIn(bookings: readonly Booking[]): string[] {
  const images: string[] = [];
  for (const { name, data } of bookings) {
    if (name === 'stage.sprite') images.push((data as StageBookings['stage.sprite']).sprite.image);
    if (name !== 'stage.costume') continue;
    const { costume } = data as StageBookings['stage.costume'];
    if (costume !== null) images.push(costume.image);
  }
  return images;
}

// Live play paints each booking when it falls due, on three canvases: the backdrop, the drawing, then sprites on top.
/** Starts a film of a render's bookings on a canvas: the stage piece's own painter, fed the bookings in run time order. */
export async function startFilm(
  api: PluginApi,
  bookings: readonly Booking[],
  { context, width, height }: StageCanvas,
): Promise<StageFilm> {
  // Stable, so bookings at the same run time keep the order they were made in.
  const inTimeOrder = bookings.toSorted((first, second) => first.runTime - second.runTime);
  const picture = makePicture();
  const backdrop = makeLayer(width, height);
  const drawing = makeLayer(width, height);
  const sprites = makeLayer(width, height);
  const painter = makeStagePainter({
    picture,
    backdropContext: backdrop.context,
    drawingContext: drawing.context,
    spriteContext: sprites.context,
    findDefaultBackground: () => readDefaultBackground(api),
    findImage: await loadImages(spriteImagesIn(bookings)),
    // A video is for anyone, so it shows effects in full, whatever this screen's motion setting.
    isMotionReduced: () => false,
  });
  painter.resize(width, height);
  let nextIndex = 0;
  return {
    paintAt(runTime) {
      let booking = inTimeOrder[nextIndex];
      while (booking !== undefined && booking.runTime <= runTime) {
        replayBooking(picture, booking);
        nextIndex += 1;
        booking = inTimeOrder[nextIndex];
      }
      painter.paint(runTime);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(backdrop.canvas, 0, 0);
      context.drawImage(drawing.canvas, 0, 0);
      context.drawImage(sprites.canvas, 0, 0);
    },
  };
}
