import { expect, test } from 'vitest';
import { toStagePoint } from '../pointer-watch';
import type { StagePointerEvent, StagePointerService, StageSprite } from '../services';
import { findPointer, leavePointer, movePointer, pressPointer, spriteAt } from '../stage-pointer';
import { startStageWorld } from './stage-world';

const TURTLE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 100, y: 0 },
  heading: 0,
  size: 40,
  layer: 'actor',
};

async function startWithPointer() {
  const world = await startStageWorld();
  world.service.showSprite(0, 'turtle.s1', TURTLE);
  world.showBooked();
  const heard: StagePointerEvent[] = [];
  const pointerService = world.api.services.get<StagePointerService>('stage.pointer');
  pointerService.listen((event) => heard.push(event));
  return { ...world, pointer: findPointer(world.api), pointerService, heard };
}

test('a point on the screen becomes a stage point, with y going up, in a scrolled view too', () => {
  const view = { left: 10, top: 20, width: 600, height: 450, middle: { x: 0, y: 0 } };
  const scrolled = { ...view, middle: { x: 100, y: -50 } };

  expect(toStagePoint(view, 310, 245)).toEqual({ x: 0, y: 0 });
  expect(toStagePoint(view, 10, 20)).toEqual({ x: -600, y: 450 });
  expect(toStagePoint(scrolled, 310, 245)).toEqual({ x: 100, y: -50 });
});

test('a sprite is hit within a square as wide as its size', async () => {
  const world = await startWithPointer();

  expect(spriteAt(world.stage.picture, { x: 119, y: 19 })).toBe('turtle.s1');
  expect(spriteAt(world.stage.picture, { x: 125, y: 0 })).toBeUndefined();
});

test('a turtle is hit before a picture shown over it later', async () => {
  const world = await startWithPointer();
  const picture: StageSprite = { ...TURTLE, image: 'big.png', size: 800, layer: 'scene' };
  world.service.showSprite(0, 'media.s1.1', picture);
  world.showBooked();

  expect(spriteAt(world.stage.picture, TURTLE.at)).toBe('turtle.s1');
  expect(spriteAt(world.stage.picture, { x: 300, y: 0 })).toBe('media.s1.1');
});

test('read gives where the pointer is and if its button is down, which leaving the stage lets go', async () => {
  const world = await startWithPointer();
  expect(world.pointerService.read()).toBeUndefined();

  pressPointer(world.pointer, world.stage.picture, { x: 5, y: 6 }, true);
  expect(world.pointerService.read()).toEqual({ at: { x: 5, y: 6 }, isDown: true });

  leavePointer(world.pointer, world.stage.picture);
  expect(world.pointerService.read()).toEqual({ at: { x: 5, y: 6 }, isDown: false });
});

test('moving onto a sprite, then off it or off the stage, tells listeners it entered and left', async () => {
  const world = await startWithPointer();
  const { picture } = world.stage;

  movePointer(world.pointer, picture, { x: 100, y: 0 });
  movePointer(world.pointer, picture, { x: 105, y: 0 });
  movePointer(world.pointer, picture, { x: 0, y: 0 });
  movePointer(world.pointer, picture, { x: 100, y: 0 });
  leavePointer(world.pointer, picture);

  expect(world.heard.map((event) => [event.kind, event.sprite])).toEqual([
    ['enterSprite', 'turtle.s1'],
    ['leaveSprite', 'turtle.s1'],
    ['enterSprite', 'turtle.s1'],
    ['leaveSprite', 'turtle.s1'],
  ]);
});

test('a button down then up on a sprite is a click on it', async () => {
  const world = await startWithPointer();

  pressPointer(world.pointer, world.stage.picture, { x: 100, y: 0 }, true);
  pressPointer(world.pointer, world.stage.picture, { x: 100, y: 0 }, false);

  expect(world.heard.map((event) => [event.kind, event.sprite])).toEqual([
    ['down', 'turtle.s1'],
    ['up', 'turtle.s1'],
    ['click', 'turtle.s1'],
  ]);
});

test('a listener that stops listening hears nothing more', async () => {
  const world = await startWithPointer();
  const later: StagePointerEvent[] = [];
  const stop = world.pointerService.listen((event) => later.push(event));

  stop();
  pressPointer(world.pointer, world.stage.picture, { x: 0, y: 0 }, true);

  expect(later).toEqual([]);
});

test('the colour at a point is read from the painted picture, even one that is partly like the background', async () => {
  const world = await startWithPointer();
  world.service.setBackground(0, { hue: 0, shade: 100, grey: 0 });
  world.showBooked();
  world.pointer.readPixel = () => ({ red: 255, green: 0, blue: 0, alpha: 255 });

  expect(world.pointerService.colorAt({ x: 0, y: 0 })).toMatchObject({ hue: 1, grey: 100 });
});

test('a clear pixel, or no stage on screen, gives the background colour', async () => {
  const world = await startWithPointer();
  const background = { hue: 0, shade: 100, grey: 0 };
  world.service.setBackground(0, background);
  world.showBooked();
  expect(world.pointerService.colorAt({ x: 0, y: 0 })).toEqual(background);

  world.pointer.readPixel = () => ({ red: 0, green: 0, blue: 0, alpha: 0 });
  expect(world.pointerService.colorAt({ x: 0, y: 0 })).toEqual(background);
  expect(world.pointerService.rgbAt({ x: 0, y: 0 })).toEqual({ red: 255, green: 255, blue: 255 });
});

test('a see-through pixel is blended with the background behind it', async () => {
  const world = await startWithPointer();
  world.service.setBackground(0, { hue: 0, shade: 100, grey: 0 });
  world.showBooked();
  world.pointer.readPixel = () => ({ red: 0, green: 0, blue: 0, alpha: 51 });

  expect(world.pointerService.rgbAt({ x: 0, y: 0 })).toEqual({ red: 204, green: 204, blue: 204 });
});
