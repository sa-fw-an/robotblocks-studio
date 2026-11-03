import type { Booking, HeadlessRender } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { StageCanvas, StagePictureService } from '../../stage/services';
import { paintPng } from '../paint-png';

const BOOKINGS: Booking[] = [{ name: 'stage.background', runTime: 0, data: { hue: 0 } }];
const RENDER: HeadlessRender = {
  bookings: BOOKINGS,
  messages: [],
  endReason: 'finished',
  endTime: 2.5,
};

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

type Painted = { bookings: readonly Booking[]; canvas: StageCanvas; endTime: number };

// A stage service that only notes what it was asked to paint.
function makeFakeStage(painted: Painted[]): StagePictureService {
  return {
    colorToCss: () => '',
    pictureAfter: () => {
      throw new Error('not used');
    },
    paint: (bookings, canvas, endTime) => {
      painted.push({ bookings, canvas, endTime });
      return Promise.resolve();
    },
    startFilm: () => {
      throw new Error('not used');
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the PNG is the stage painted by the stage service, 1200 by 900 pixels', async () => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  const painted: Painted[] = [];

  const file = await paintPng(makeFakeStage(painted), RENDER);

  expect(file.type).toBe('image/png');
  expect(painted).toHaveLength(1);
  expect(painted[0]?.bookings).toBe(BOOKINGS);
  expect(painted[0]?.canvas).toMatchObject({ width: 1200, height: 900 });
  expect(painted[0]?.canvas.context).toBe(FakeCanvas.made[0]?.context);
});

test('the PNG shows the stage at the run time the render ended, so an animated GIF shows its frame then', async () => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  const painted: Painted[] = [];

  await paintPng(makeFakeStage(painted), RENDER);

  expect(painted[0]?.endTime).toBe(2.5);
});
