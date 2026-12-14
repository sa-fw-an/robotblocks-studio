// @vitest-environment happy-dom
import type { Booking } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { StagePictureService, StageSprite, StageSpritesService } from '../services';
import type { SpriteImage } from '../sprite-frames';
import { makeStagePainter } from '../stage-painter';
import { dressedSprites, makePicture, placeSprite } from '../stage-picture';
import { makeFakeContext } from './fake-context';
import type { FakeContext } from './fake-context';
import { colorOf, GIF_URL, RED_THEN_BLUE, stubBrowserGif } from './gif-world';
import { startStageWorld } from './stage-world';

const WHITE = { hue: 0, shade: 100, grey: 0 };
const GIF_SPRITE: StageSprite = {
  image: GIF_URL,
  at: { x: 0, y: 0 },
  heading: 0,
  size: 40,
  layer: 'scene',
};
const FRAMES = [new Image(), new Image()];
// Two frames of 0.1 s each, looping forever.
const ANIMATED: SpriteImage = {
  image: new Image(),
  width: 10,
  height: 10,
  animation: { frames: FRAMES.map((image) => ({ image, delay: 10 })), plays: Infinity },
};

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

function startPainter(findImage: () => SpriteImage) {
  const picture = makePicture();
  const spriteContext = makeFakeContext();
  const painter = makeStagePainter({
    picture,
    backdropContext: makeFakeContext(),
    drawingContext: makeFakeContext(),
    spriteContext,
    findDefaultBackground: () => WHITE,
    isMotionReduced: () => false,
    findImage,
  });
  return { picture, painter, spriteContext };
}

function gifShownAt(runTime: number): Booking {
  return { name: 'stage.sprite', runTime, data: { id: 'media.s1.1', sprite: GIF_SPRITE } };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a sprite that moves keeps its GIF playing, and a new costume starts it again', async () => {
  const world = await startStageWorld();
  world.service.showSprite(0, 'turtle.s1', GIF_SPRITE);
  world.service.showSprite(0.5, 'turtle.s1', { ...GIF_SPRITE, at: { x: 10, y: 0 } });
  world.showBooked();
  const moved = dressedSprites(world.stage.picture)[0]?.shownAt;

  world.api.services
    .get<StageSpritesService>('stage.sprites')
    .setCostume(2, 'turtle.s1', { image: 'blob:dog', size: 40 });
  world.showBooked();

  expect([moved, dressedSprites(world.stage.picture)[0]?.shownAt]).toEqual([0, 2]);
});

test('the painter paints the frame for the run time since the GIF showed, and says it moves', () => {
  const { picture, painter, spriteContext } = startPainter(() => ANIMATED);
  placeSprite(picture, 'media.s1.1', GIF_SPRITE, 1);

  const isAnimated = painter.paint(1.15);

  expect(isAnimated).toBe(true);
  expect(spriteContext.drawnImages.at(-1)).toBe(FRAMES[1]);
});

test('a still picture paints as before, and the painter says nothing moves', () => {
  const image = new Image();
  const { picture, painter, spriteContext } = startPainter(() => ({
    image,
    width: 10,
    height: 10,
  }));
  placeSprite(picture, 'turtle.s1', GIF_SPRITE, 0);

  const isAnimated = painter.paint(5);

  expect(isAnimated).toBe(false);
  expect(spriteContext.drawnImages).toEqual([image]);
});

test('a film shows the GIF frame due at each run time, the same every time', async () => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  stubBrowserGif(RED_THEN_BLUE);
  const world = await startStageWorld();
  const service = world.api.services.get<StagePictureService>('stage.picture');
  const filmColors = async () => {
    FakeCanvas.contexts = [];
    const film = await service.startFilm([gifShownAt(1)], {
      context: makeFakeContext(),
      width: 960,
      height: 720,
    });
    return [1, 1.4, 1.5, 2.2].map((runTime) => {
      film.paintAt(runTime);
      return colorOf(FakeCanvas.contexts[2]?.drawnImages.at(-1));
    });
  };

  const [first, second] = [await filmColors(), await filmColors()];

  expect(first).toEqual(['red', 'red', 'blue', 'red']);
  expect(second).toEqual(first);
});

test('the end picture shows the GIF frame at the run time the render ended', async () => {
  stubBrowserGif(RED_THEN_BLUE);
  const world = await startStageWorld();
  const service = world.api.services.get<StagePictureService>('stage.picture');
  const context = makeFakeContext();

  await service.paint([gifShownAt(0)], { context, width: 1200, height: 900 }, 0.75);

  expect(colorOf(context.drawnImages.at(-1))).toBe('blue');
});
