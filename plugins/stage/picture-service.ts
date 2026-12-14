import type { Booking, PluginApi } from '@rbs/plugin-api';
import { colorToCss } from './color-model';
import { paintBackdrop } from './paint-backdrop';
import { paintDrawing } from './paint-drawing';
import type { StageFrame } from './paint-drawing';
import { paintSpritesOnTop } from './paint-sprites';
import type { FindImage } from './paint-sprites';
import type { StageCanvas, StageEndPicture, StagePictureService } from './services';
import { replayBooking } from './replay-booking';
import { readDefaultBackground } from './settings';
import { loadImages } from './sprite-images';
import { startFilm } from './stage-film';
import { findStage } from './stage-booking';
import { dressedSprites, makePicture } from './stage-picture';
import type { StagePicture } from './stage-picture';

// The drawings are copied, so later changes to the stage don't change the copy.
function endPictureOf(api: PluginApi, picture: StagePicture): StageEndPicture {
  return {
    background: picture.background ?? readDefaultBackground(api),
    grid: picture.grid,
    middle: picture.middle,
    drawings: [...picture.drawings],
    sprites: dressedSprites(picture).map(({ sprite, shownAt, effect }) => ({
      sprite,
      shownAt,
      effect,
    })),
  };
}

/** What the stage shows after these bookings, starting from a fresh, empty stage. */
function pictureAfter(api: PluginApi, bookings: readonly Booking[]): StageEndPicture {
  const picture = makePicture();
  for (const booking of bookings) replayBooking(picture, booking);
  return endPictureOf(api, picture);
}

// Sprite pictures load first, so every sprite is painted.
async function paintOn(canvas: StageCanvas, picture: StageEndPicture, runTime: number) {
  const findImage = await loadImages(picture.sprites.map(({ sprite }) => sprite.image));
  const frame = { ...canvas, middle: picture.middle };
  paintEndPicture(frame, picture, findImage, runTime);
}

/** Paints a whole picture at once, with the stage piece's rules: backdrop and grid, drawings, then sprites on top as they show at `runTime`. */
export function paintEndPicture(
  frame: StageFrame,
  picture: StageEndPicture,
  findImage: FindImage,
  runTime: number,
): void {
  paintBackdrop(frame, picture.background, picture.grid);
  for (const drawing of picture.drawings) paintDrawing(frame.context, drawing);
  // A saved picture is for anyone, so it shows effects in full, whatever this screen's motion setting.
  paintSpritesOnTop(frame, picture.sprites, findImage, { runTime, isMotionReduced: false });
}

/** The `stage.picture` service, for picture exporters. */
export function makePictureService(api: PluginApi): StagePictureService {
  return {
    colorToCss,
    pictureAfter: (bookings) => pictureAfter(api, bookings),
    // A still picture shows an animated GIF's frame at the end of the run, as Play leaves it then.
    paint: (bookings, canvas, endTime) => paintOn(canvas, pictureAfter(api, bookings), endTime),
    pictureNow: () => endPictureOf(api, findStage(api).picture),
    // The run time now, as the stage piece reads it, so a GIF shows the frame the screen shows.
    paintNow: (canvas) => {
      const runTimeNow = api.time.now() - api.time.toClockTime(0);
      return paintOn(canvas, endPictureOf(api, findStage(api).picture), runTimeNow);
    },
    startFilm: (bookings, canvas) => startFilm(api, bookings, canvas),
  };
}
