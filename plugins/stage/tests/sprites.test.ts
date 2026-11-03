import { expect, test } from 'vitest';
import type { StageSprite, StageSpritesService } from '../services';
import { dressedSprites } from '../stage-picture';
import { startStageWorld } from './stage-world';

const SPRITE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 10, y: 20 },
  heading: 90,
  size: 40,
  layer: 'actor',
};
const AVATAR = { image: 'drum.png', size: 55 };

async function startWithSprites() {
  const world = await startStageWorld();
  return { ...world, sprites: world.api.services.get<StageSpritesService>('stage.sprites') };
}

test('a costume is booked at its run time and the sprite wears it once due', async () => {
  const world = await startWithSprites();
  world.service.showSprite(0, 'turtle.s1', SPRITE);

  world.sprites.setCostume(1.5, 'turtle.s1', AVATAR);

  expect(world.bookings.map((booking) => booking.at)).toEqual([0, 1.5]);
  world.showBooked();
  expect(dressedSprites(world.stage.picture)).toEqual([
    { id: 'turtle.s1', sprite: { ...SPRITE, ...AVATAR }, shownAt: 1.5 },
  ]);
});

test('setting no costume puts the sprite back in its own picture', async () => {
  const world = await startWithSprites();
  world.service.showSprite(0, 'turtle.s1', SPRITE);
  world.sprites.setCostume(0, 'turtle.s1', AVATAR);

  world.sprites.setCostume(1, 'turtle.s1', undefined);
  world.showBooked();

  expect(dressedSprites(world.stage.picture)).toEqual([
    { id: 'turtle.s1', sprite: SPRITE, shownAt: 1 },
  ]);
});

test('Play takes every costume off', async () => {
  const world = await startWithSprites();
  world.sprites.setCostume(0, 'turtle.s1', AVATAR);
  world.showBooked();

  await world.playAgain();

  expect(world.stage.picture.costumes.size).toBe(0);
});

test('find sprite gives where a sprite was last booked, before it is due', async () => {
  const world = await startWithSprites();

  world.service.showSprite(2, 'turtle.s1', SPRITE);

  expect(world.sprites.findSprite('turtle.s1')).toEqual(SPRITE);
  expect(world.stage.picture.sprites.size).toBe(0);
});

test('find sprite knows nothing of a hidden sprite, or after Play', async () => {
  const world = await startWithSprites();
  world.service.showSprite(0, 'turtle.s1', SPRITE);
  world.service.showSprite(0, 'turtle.s2', SPRITE);

  world.service.hideSprite(1, 'turtle.s1');
  expect(world.sprites.findSprite('turtle.s1')).toBeUndefined();
  await world.playAgain();
  expect(world.sprites.findSprite('turtle.s2')).toBeUndefined();
});

test('a headless run keeps its own sprites, so the screen’s stay as they were', async () => {
  const world = await startWithSprites();
  world.service.showSprite(0, 'turtle.s1', SPRITE);
  await world.playAgain(true);

  world.service.showSprite(0, 'turtle.s1', { ...SPRITE, at: { x: 0, y: 0 } });
  expect(world.sprites.findSprite('turtle.s1')?.at).toEqual({ x: 0, y: 0 });
  await world.clickStack();

  expect(world.sprites.findSprite('turtle.s1')).toEqual(SPRITE);
});

test('a headless render records a costume as data', async () => {
  const world = await startWithSprites();
  await world.playAgain(true);
  world.render.isOn = true;

  world.sprites.setCostume(0.5, 'turtle.s1', AVATAR);
  world.sprites.setCostume(1, 'turtle.s1', undefined);

  expect(world.bookings).toEqual([]);
  expect(world.render.recorded).toEqual([
    { name: 'stage.costume', runTime: 0.5, data: { id: 'turtle.s1', costume: AVATAR } },
    { name: 'stage.costume', runTime: 1, data: { id: 'turtle.s1', costume: null } },
  ]);
});
