// @vitest-environment happy-dom
import type { Booking } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type {
  StagePictureService,
  StageSprite,
  StageSpriteEffect,
  StageSpritesService,
} from '../services';
import { makeStagePainter } from '../stage-painter';
import { dressedSprites, makePicture, placeSprite, startEffect } from '../stage-picture';
import { makeFakeContext } from './fake-context';
import type { FakeContext } from './fake-context';
import { GIF_URL, RED_THEN_BLUE, stubBrowserGif } from './gif-world';
import { startStageWorld } from './stage-world';

const WHITE = { hue: 0, shade: 100, grey: 0 };
const SPRITE: StageSprite = {
  image: GIF_URL,
  at: { x: 0, y: 0 },
  heading: 0,
  size: 40,
  layer: 'actor',
};
const GROW: StageSpriteEffect = { kind: 'grow', seconds: 0.2 };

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

function startPainter(isMotionReduced = false) {
  const picture = makePicture();
  const spriteContext = makeFakeContext();
  const image = new Image();
  const painter = makeStagePainter({
    picture,
    backdropContext: makeFakeContext(),
    drawingContext: makeFakeContext(),
    spriteContext,
    findDefaultBackground: () => WHITE,
    isMotionReduced: () => isMotionReduced,
    findImage: () => ({ image, width: 10, height: 10 }),
  });
  return { picture, painter, spriteContext };
}

// The calls that drew a picture or moved to it, like `drawImage(-24, -24, 48, 48)`.
function paintCalls(context: FakeContext | undefined): string[] {
  const calls = context?.calls ?? [];
  return calls.filter((call) => call.startsWith('drawImage') || call.startsWith('translate'));
}

/** Paints one sprite whose effect started at run time 1, and gives back the context it painted on. */
function paintAt(effect: StageSpriteEffect, runTime: number, isMotionReduced = false): FakeContext {
  const { picture, painter, spriteContext } = startPainter(isMotionReduced);
  placeSprite(picture, 'turtle.s1', SPRITE, 0);
  startEffect(picture, 'turtle.s1', effect, 1);
  spriteContext.calls.length = 0;
  painter.paint(runTime);
  return spriteContext;
}

function paintedAt(effect: StageSpriteEffect, runTime: number, isMotionReduced = false): string[] {
  return paintCalls(paintAt(effect, runTime, isMotionReduced));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test('grow paints the sprite 1.2 times its size halfway through, and its own size after', () => {
  expect(paintedAt(GROW, 1.1)).toEqual(['translate(0, 0)', 'drawImage(-24, -24, 48, 48)']);
  expect(paintedAt(GROW, 2)).toEqual(['translate(0, 0)', 'drawImage(-20, -20, 40, 40)']);
});

test('with reduced motion a grow keeps its size and paints a lighter copy on top instead', () => {
  expect(paintedAt(GROW, 1.1, true)).toEqual([
    'translate(0, 0)',
    'drawImage(-20, -20, 40, 40)',
    'drawImage(-20, -20, 40, 40)',
  ]);
  expect(paintedAt(GROW, 2, true)).toEqual(['translate(0, 0)', 'drawImage(-20, -20, 40, 40)']);
});

test('rise floats the sprite up and fades it as it goes', () => {
  const rise: StageSpriteEffect = { kind: 'rise', seconds: 1 };

  expect(paintedAt(rise, 1.5)).toEqual(['translate(0, 15)', 'drawImage(-20, -20, 40, 40)']);
  expect(paintAt(rise, 1.5).globalAlpha).toBe(0.5);
});

test('with reduced motion a rise never moves and never shows', () => {
  const rise: StageSpriteEffect = { kind: 'rise', seconds: 1 };

  expect(paintedAt(rise, 1.5, true)[0]).toBe('translate(0, 0)');
  expect(paintAt(rise, 1.5, true).globalAlpha).toBe(0);
});

test('the painter asks for more screen frames only while an effect runs', () => {
  const { picture, painter } = startPainter();
  placeSprite(picture, 'turtle.s1', SPRITE, 0);
  startEffect(picture, 'turtle.s1', GROW, 1);

  expect([painter.paint(1.1), painter.paint(1.3)]).toEqual([true, false]);
});

test('moving a sprite keeps its effect, and taking it off ends it', async () => {
  const world = await startStageWorld();
  const sprites = world.api.services.get<StageSpritesService>('stage.sprites');
  world.service.showSprite(0, 'turtle.s1', SPRITE);
  sprites.playEffect(1, 'turtle.s1', GROW);
  world.service.showSprite(1.1, 'turtle.s1', { ...SPRITE, at: { x: 10, y: 0 } });
  world.showBooked();
  const kept = dressedSprites(world.stage.picture)[0]?.effect;

  world.service.hideSprite(2, 'turtle.s1');
  world.service.showSprite(3, 'turtle.s1', SPRITE);
  world.showBooked();

  expect(kept).toEqual({ effect: GROW, startedAt: 1 });
  expect(dressedSprites(world.stage.picture)[0]?.effect).toBeUndefined();
});

test('a render records the effect, and its film shows it at its run time and not long after', async () => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
  stubBrowserGif(RED_THEN_BLUE);
  const world = await startStageWorld();
  await world.playAgain(true);
  const sprites = world.api.services.get<StageSpritesService>('stage.sprites');
  world.service.showSprite(0, 'turtle.s1', SPRITE);
  sprites.playEffect(1, 'turtle.s1', GROW);
  const bookings: Booking[] = world.render.recorded;
  const service = world.api.services.get<StagePictureService>('stage.picture');
  FakeCanvas.contexts = [];
  const film = await service.startFilm(bookings, {
    context: makeFakeContext(),
    width: 1200,
    height: 900,
  });
  const spriteLayer = FakeCanvas.contexts[2];
  const sizeAt = (runTime: number) => {
    film.paintAt(runTime);
    return paintCalls(spriteLayer).at(-1);
  };

  expect([sizeAt(0.5), sizeAt(1.1), sizeAt(3)]).toEqual([
    'drawImage(-20, -20, 40, 40)',
    'drawImage(-24, -24, 48, 48)',
    'drawImage(-20, -20, 40, 40)',
  ]);
});

test('the end picture shows an effect as it looks at the render end time', async () => {
  stubBrowserGif(RED_THEN_BLUE);
  const world = await startStageWorld();
  const service = world.api.services.get<StagePictureService>('stage.picture');
  const context = makeFakeContext();
  const bookings: Booking[] = [
    { name: 'stage.sprite', runTime: 0, data: { id: 'turtle.s1', sprite: SPRITE } },
    { name: 'stage.effect', runTime: 1, data: { id: 'turtle.s1', effect: GROW } },
  ];

  await service.paint(bookings, { context, width: 1200, height: 900 }, 1.1);

  expect(paintCalls(context).at(-1)).toBe('drawImage(-24, -24, 48, 48)');
});
