import type { Booking } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { StageCanvas, StagePictureService } from '../../stage/services';
import { paintPng } from '../paint-png';

const BOOKINGS: Booking[] = [{ name: 'stage.background', runTime: 0, data: { hue: 0 } }];

// A stand-in for the browser's OffscreenCanvas: its context is a plain mark, and its file is a tiny blob.
class FakeCanvas {
  static made: FakeCanvas[] = [];
  readonly context = { isFake: true };
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    FakeCanvas.made.push(this);
  }
  getContext() {
    return this.context;
  }
  convertToBlob(options: { type: string }) {
    return Promise.resolve(new Blob(['png'], options));
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the PNG is the stage painted by the stage service, 1200 by 900 pixels', async () => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  const painted: { bookings: readonly Booking[]; canvas: StageCanvas }[] = [];
  const stage: StagePictureService = {
    colorToCss: () => '',
    pictureAfter: () => {
      throw new Error('not used');
    },
    paint: (bookings, canvas) => {
      painted.push({ bookings, canvas });
      return Promise.resolve();
    },
    startFilm: () => {
      throw new Error('not used');
    },
  };

  const file = await paintPng(stage, BOOKINGS);

  expect(file.type).toBe('image/png');
  expect(painted).toHaveLength(1);
  expect(painted[0]?.bookings).toBe(BOOKINGS);
  expect(painted[0]?.canvas).toMatchObject({ width: 1200, height: 900 });
  expect(painted[0]?.canvas.context).toBe(FakeCanvas.made[0]?.context);
});
