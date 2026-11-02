import type { Booking, PluginApi } from '@rbs/plugin-api';
import { colorToCss } from './color-model';
import { paintBackdrop } from './paint-backdrop';
import { paintDrawing } from './paint-drawing';
import type { StageFrame } from './paint-drawing';
import { paintSpritesOnTop } from './paint-sprites';
import type { FindImage } from './paint-sprites';
import type { StageEndPicture, StagePictureService } from './services';
import { replayBooking } from './replay-booking';
import { readDefaultBackground } from './settings';
import { loadImages } from './sprite-images';
import { startFilm } from './stage-film';
import { dressedSprites, makePicture } from './stage-picture';

/** What the stage shows after these bookings, starting from a fresh, empty stage. */
function pictureAfter(api: PluginApi, bookings: readonly Booking[]): StageEndPicture {
  const picture = makePicture();
  for (const booking of bookings) replayBooking(picture, booking);
  return {
    background: picture.background ?? readDefaultBackground(api),
    grid: picture.grid,
    middle: picture.middle,
    drawings: picture.drawings,
    sprites: dressedSprites(picture).map((dressed) => dressed.sprite),
  };
}

/** Paints a whole picture at once, with the stage piece's rules: backdrop and grid, drawings, then sprites on top. */
export function paintEndPicture(
  frame: StageFrame,
  picture: StageEndPicture,
  findImage: FindImage,
): void {
  paintBackdrop(frame, picture.background, picture.grid);
  for (const drawing of picture.drawings) paintDrawing(frame.context, drawing);
  paintSpritesOnTop(frame, picture.sprites, findImage);
}

/** The `stage.picture` service, for picture exporters (11 §6.2). */
export function makePictureService(api: PluginApi): StagePictureService {
  return {
    colorToCss,
    pictureAfter: (bookings) => pictureAfter(api, bookings),
    async paint(bookings, { context, width, height }) {
      const picture = pictureAfter(api, bookings);
      const findImage = await loadImages(picture.sprites.map((sprite) => sprite.image));
      paintEndPicture({ context, width, height, middle: picture.middle }, picture, findImage);
    },
    startFilm: (bookings, canvas) => startFilm(api, bookings, canvas),
  };
}
