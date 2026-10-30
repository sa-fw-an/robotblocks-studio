import type { Booking, PluginApi } from '@rbs/plugin-api';
import { colorToCss } from './color-model';
import { paintBackdrop } from './paint-backdrop';
import { paintDrawing } from './paint-drawing';
import type { StageFrame } from './paint-drawing';
import { paintSpritesOnTop } from './paint-sprites';
import type { FindImage } from './paint-sprites';
import type { StageBookings, StageEndPicture, StagePictureService } from './services';
import { readDefaultBackground } from './settings';
import { loadImages } from './sprite-images';
import {
  addDrawing,
  dressedSprites,
  GRID_KINDS,
  makePicture,
  placeSprite,
  removeSprite,
  setBackground,
  setGrid,
  setMiddle,
} from './stage-picture';
import type { StagePicture } from './stage-picture';

// Each booking's data is exactly what the stage recorded under its name (stage-booking.ts), so it is read back as that type.
function replay(picture: StagePicture, booking: Booking): void {
  switch (booking.name) {
    case 'stage.drawing':
      addDrawing(picture, booking.data as StageBookings['stage.drawing']);
      return;
    case 'stage.sprite': {
      const { id, sprite } = booking.data as StageBookings['stage.sprite'];
      placeSprite(picture, id, sprite);
      return;
    }
    case 'stage.spriteHidden':
      removeSprite(picture, (booking.data as StageBookings['stage.spriteHidden']).id);
      return;
    case 'stage.background':
      setBackground(picture, booking.data as StageBookings['stage.background']);
      return;
    case 'stage.grid':
      setGrid(picture, GRID_KINDS.find((kind) => kind === booking.data) ?? 'none');
      return;
    case 'stage.rowGrid':
      setGrid(picture, booking.data as StageBookings['stage.rowGrid']);
      return;
    case 'stage.scroll': {
      const by = booking.data as StageBookings['stage.scroll'];
      setMiddle(picture, { x: picture.middle.x + by.x, y: picture.middle.y + by.y });
      return;
    }
  }
}

/** What the stage shows after these bookings, starting from a fresh, empty stage. */
function pictureAfter(api: PluginApi, bookings: readonly Booking[]): StageEndPicture {
  const picture = makePicture();
  for (const booking of bookings) replay(picture, booking);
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
  };
}
