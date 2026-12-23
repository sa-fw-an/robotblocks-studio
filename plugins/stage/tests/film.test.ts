// @vitest-environment happy-dom
import type { Booking } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { StageDrawing, StageFilm, StagePictureService, StageSprite } from '../services';
import { callNames, makeFakeContext } from './fake-context';
import type { FakeContext } from './fake-context';
import { GIF_URL, RED_THEN_BLUE, stubBrowserGif } from './gif-world';
import { startStageWorld } from './stage-world';

const PEN = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 4 };

// A stand-in for the browser's OffscreenCanvas, keeping each context it makes: the backdrop layer, the drawing layer, then the sprites.
class FakeCanvas {
  static contexts: FakeContext[] = [];
  readonly context = makeFakeContext();
  constructor() {
    FakeCanvas.contexts.push(this.context);
  }
  getContext() {
    return this.context;
  }
}

function lineAt(x: number, runTime: number): Booking {
  const drawing: StageDrawing = {
    kind: 'line',
    points: [
      { x, y: 0 },
      { x, y: 10 },
    ],
    pen: PEN,
  };
  return { name: 'stage.drawing', runTime, data: drawing };
}

function strokesOn(context: FakeContext | undefined): number {
  const names = context === undefined ? [] : callNames(context);
  return names.filter((name) => name === 'stroke').length;
}

async function startTestFilm(
  bookings: Booking[],
): Promise<{ film: StageFilm; canvas: FakeContext }> {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  FakeCanvas.contexts = [];
  const world = await startStageWorld();
  const service = world.api.services.get<StagePictureService>('stage.picture');
  const canvas = makeFakeContext();
  const film = await service.startFilm(bookings, { context: canvas, width: 960, height: 720 });
  return { film, canvas };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a frame shows only the drawings booked at or before its run time', async () => {
  const { film } = await startTestFilm([lineAt(0, 0), lineAt(10, 1), lineAt(20, 2)]);

  film.paintAt(1);

  expect(strokesOn(FakeCanvas.contexts[1])).toBe(2);
});

test('each frame paints only the drawings that are new since the frame before', async () => {
  const { film } = await startTestFilm([lineAt(0, 0), lineAt(10, 1), lineAt(20, 2)]);
  film.paintAt(1);
  const drawingLayer = FakeCanvas.contexts[1];
  if (drawingLayer !== undefined) drawingLayer.calls.length = 0;

  film.paintAt(2);

  expect(strokesOn(drawingLayer)).toBe(1);
});

test('bookings recorded out of time order show at their own run time', async () => {
  const { film } = await startTestFilm([lineAt(10, 2), lineAt(0, 0)]);

  film.paintAt(1);

  expect(strokesOn(FakeCanvas.contexts[1])).toBe(1);
});

test('a turtle wearing a costume shows in the film', async () => {
  stubBrowserGif(RED_THEN_BLUE);
  const sprite: StageSprite = {
    image: 'blob:turtle',
    at: { x: 0, y: 0 },
    heading: 0,
    size: 40,
    layer: 'actor',
  };
  const costume = { image: GIF_URL, size: 55 };
  const { film } = await startTestFilm([
    { name: 'stage.sprite', runTime: 0, data: { id: 'turtle.s1', sprite } },
    { name: 'stage.costume', runTime: 1, data: { id: 'turtle.s1', costume } },
  ]);
  film.paintAt(0);

  film.paintAt(1);

  expect(FakeCanvas.contexts[2]?.drawnImages).toHaveLength(2);
});

test('each frame copies the backdrop, the drawing, then the sprites on top, onto the canvas', async () => {
  const { film, canvas } = await startTestFilm([lineAt(0, 0)]);

  film.paintAt(0);

  expect(callNames(canvas)).toEqual(['setTransform', 'drawImage', 'drawImage', 'drawImage']);
});
