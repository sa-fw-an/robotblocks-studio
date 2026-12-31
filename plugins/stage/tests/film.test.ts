// @vitest-environment happy-dom
import type { Booking } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { StageDrawing, StageFilm, StagePictureService, StageSprite } from '../services';
import { callNames, FakeCanvas, makeFakeContext } from './fake-context';
import type { FakeContext } from './fake-context';
import { GIF_URL, RED_THEN_BLUE, stubBrowserGif } from './gif-world';
import { startStageWorld } from './stage-world';

const PEN = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 4 };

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

test('each frame adds the drawings due by its run time, in whatever order they were recorded', async () => {
  const { film } = await startTestFilm([lineAt(20, 2), lineAt(0, 0), lineAt(10, 1)]);
  const strokesAt = (runTime: number) => {
    film.paintAt(runTime);
    return strokesOn(FakeCanvas.contexts[1]);
  };

  expect([strokesAt(1), strokesAt(2)]).toEqual([2, 3]);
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

  const [plain, dressed] = FakeCanvas.contexts[2]?.drawnImages ?? [];
  expect(dressed).toBeDefined();
  expect(dressed).not.toBe(plain);
});

test('each frame copies the backdrop, the drawing, then the sprites on top, onto the canvas', async () => {
  const { film, canvas } = await startTestFilm([lineAt(0, 0)]);

  film.paintAt(0);

  expect(callNames(canvas)).toEqual(['setTransform', 'drawImage', 'drawImage', 'drawImage']);
});
