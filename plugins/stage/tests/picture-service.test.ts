// @vitest-environment happy-dom
import type { Booking } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { NAMED_COLORS } from '../named-colors';
import { paintEndPicture } from '../picture-service';
import type { StageDrawing, StagePictureService, StageSprite } from '../services';
import { callNames, makeFakeContext } from './fake-context';
import { startStageWorld } from './stage-world';

const RED = { hue: 0, shade: 50, grey: 100 };
const PEN = { color: RED, translucency: 0, size: 4 };
const SPRITE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 0, y: 0 },
  heading: 0,
  size: 40,
  layer: 'actor',
};

function line(x: number): StageDrawing {
  return {
    kind: 'line',
    points: [
      { x, y: 0 },
      { x, y: 10 },
    ],
    pen: PEN,
  };
}

function booked(name: string, data: Booking['data'], runTime = 0): Booking {
  return { name, runTime, data };
}

async function pictureService(): Promise<StagePictureService> {
  const world = await startStageWorld({ 'stage.background': 'black' });
  return world.api.services.get<StagePictureService>('stage.picture');
}

test('the picture after a render keeps only the drawings since the last clear', async () => {
  const service = await pictureService();

  const picture = service.pictureAfter([
    booked('stage.drawing', line(0)),
    booked('stage.drawing', { kind: 'clear' }),
    booked('stage.drawing', line(10)),
    booked('sound.note', { hz: 440 }),
  ]);

  expect(picture.drawings).toEqual([line(10)]);
});

test('with no background block the picture shows the "default background" setting', async () => {
  const service = await pictureService();

  const picture = service.pictureAfter([]);

  expect(picture.background).toEqual(NAMED_COLORS.black);
});

test('background, grid, scroll and sprites end as the last bookings left them', async () => {
  const service = await pictureService();

  const picture = service.pictureAfter([
    booked('stage.background', RED),
    booked('stage.grid', 'polar'),
    booked('stage.scroll', { x: 100, y: -50 }),
    booked('stage.scroll', { x: 20, y: 0 }),
    booked('stage.sprite', { id: 'a', sprite: SPRITE }),
    booked('stage.sprite', { id: 'b', sprite: SPRITE }),
    booked('stage.spriteHidden', { id: 'a' }),
  ]);

  expect(picture.background).toEqual(RED);
  expect(picture.grid).toBe('polar');
  expect(picture.middle).toEqual({ x: 120, y: -50 });
  expect(picture.sprites).toEqual([{ sprite: SPRITE, shownAt: 0 }]);
});

test('a sprite wears its costume in the picture after a render, and takes it off again', async () => {
  const service = await pictureService();
  const costume = { image: 'blob:cat', size: 60 };

  const dressed = service.pictureAfter([
    booked('stage.sprite', { id: 'a', sprite: SPRITE }),
    booked('stage.costume', { id: 'a', costume }),
  ]);
  const undressed = service.pictureAfter([
    booked('stage.sprite', { id: 'a', sprite: SPRITE }),
    booked('stage.costume', { id: 'a', costume }),
    booked('stage.costume', { id: 'a', costume: null }),
  ]);

  expect(dressed.sprites).toEqual([{ sprite: { ...SPRITE, ...costume }, shownAt: 0 }]);
  expect(undressed.sprites).toEqual([{ sprite: SPRITE, shownAt: 0 }]);
});

test('painting a whole picture paints the backdrop, each drawing, then the sprites on top', () => {
  const context = makeFakeContext();
  const picture = {
    background: RED,
    grid: 'none' as const,
    middle: { x: 0, y: 0 },
    drawings: [line(0), line(10)],
    sprites: [{ sprite: SPRITE, shownAt: 0 }],
  };

  const findImage = () => ({ image: new Image(), width: 40, height: 40 });
  paintEndPicture(
    { context, width: 1200, height: 900, middle: picture.middle },
    picture,
    findImage,
    0,
  );

  const names = callNames(context);
  expect(names[1]).toBe('fillRect');
  expect(names.filter((name) => name === 'stroke')).toHaveLength(2);
  expect(names.at(-2)).toBe('drawImage');
  expect(names).not.toContain('clearRect');
});

test('the service paints a render with no sprites onto a canvas', async () => {
  const service = await pictureService();
  const context = makeFakeContext();

  await service.paint([booked('stage.drawing', line(0))], { context, width: 1200, height: 900 }, 0);

  expect(callNames(context)).toContain('stroke');
});

test('the picture now is what the stage shows, kept as it was when asked', async () => {
  const world = await startStageWorld();
  const service = world.api.services.get<StagePictureService>('stage.picture');
  world.service.draw(0, line(0));
  world.showBooked();

  const picture = service.pictureNow();
  world.service.draw(1, line(10));
  world.showBooked();

  expect(picture.drawings).toEqual([line(0)]);
});

test('the service paints the stage as it is now onto a canvas', async () => {
  const world = await startStageWorld();
  const service = world.api.services.get<StagePictureService>('stage.picture');
  world.service.draw(0, line(0));
  world.showBooked();
  const context = makeFakeContext();

  await service.paintNow({ context, width: 1200, height: 900 });

  expect(callNames(context)).toContain('stroke');
});
