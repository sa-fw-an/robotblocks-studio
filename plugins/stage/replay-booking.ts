import type { Booking } from '@rbs/plugin-api';
import type { StageBookings } from './services';
import {
  addDrawing,
  GRID_KINDS,
  placeSprite,
  removeSprite,
  setBackground,
  setCostume,
  setGrid,
  setMiddle,
  startEffect,
} from './stage-picture';
import type { StagePicture } from './stage-picture';

// Each booking's data is exactly what the stage recorded under its name (stage-booking.ts), so it is read back as that type.
/** Makes the change one recorded booking stands for, as live play does when it falls due. Other plugins' bookings are skipped. */
export function replayBooking(picture: StagePicture, booking: Booking): void {
  switch (booking.name) {
    case 'stage.drawing':
      addDrawing(picture, booking.data as StageBookings['stage.drawing']);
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
    default:
      replaySpriteBooking(picture, booking);
  }
}

function replaySpriteBooking(picture: StagePicture, booking: Booking): void {
  switch (booking.name) {
    case 'stage.sprite': {
      const { id, sprite } = booking.data as StageBookings['stage.sprite'];
      placeSprite(picture, id, sprite, booking.runTime);
      return;
    }
    case 'stage.costume': {
      const { id, costume } = booking.data as StageBookings['stage.costume'];
      setCostume(picture, id, costume ?? undefined, booking.runTime);
      return;
    }
    case 'stage.spriteHidden':
      removeSprite(picture, (booking.data as StageBookings['stage.spriteHidden']).id);
      return;
    case 'stage.effect': {
      const { id, effect } = booking.data as StageBookings['stage.effect'];
      startEffect(picture, id, effect, booking.runTime);
      return;
    }
  }
}
