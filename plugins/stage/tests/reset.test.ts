import { expect, test } from 'vitest';
import type { StageSprite } from '../services';
import { startStageWorld } from './stage-world';

const LINE = {
  kind: 'line',
  points: [
    { x: 0, y: 0 },
    { x: 0, y: 100 },
  ],
  pen: { color: { hue: 70, shade: 50, grey: 100 }, translucency: 0, size: 3 },
} as const;
const SPRITE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 0, y: 0 },
  heading: 90,
  size: 40,
  layer: 'actor',
};

async function startWithDrawing(settings = {}) {
  const world = await startStageWorld(settings);
  world.service.draw(0, LINE);
  world.service.showSprite(0, 'stack-1', SPRITE);
  world.service.setBackground(0, { hue: 20, shade: 50, grey: 100 });
  world.service.scroll(0, { x: 50, y: 50 });
  world.showBooked();
  return world;
}

test('with "keep drawing" off, Play clears the drawing', async () => {
  const world = await startWithDrawing();

  await world.playAgain();

  expect(world.stage.picture.drawings).toEqual([]);
  expect(world.stage.picture.background).toBeUndefined();
  expect(world.stage.picture.middle).toEqual({ x: 0, y: 0 });
  expect(world.service.edges().left).toBe(-600);
});

test('with "keep drawing" on, Play keeps the drawing and background', async () => {
  const world = await startWithDrawing({ 'stage.keepDrawing': true });

  await world.playAgain();

  expect(world.stage.picture.drawings).toEqual([LINE]);
  expect(world.stage.picture.background).toEqual({ hue: 20, shade: 50, grey: 100 });
});

test('Play takes every sprite off the stage, so their plugins show them afresh', async () => {
  const world = await startWithDrawing({ 'stage.keepDrawing': true });

  await world.playAgain();

  expect(world.stage.picture.sprites.size).toBe(0);
});

test('Play books nothing: the run has not started yet', async () => {
  const world = await startWithDrawing();

  await world.playAgain();

  expect(world.bookings).toEqual([]);
});

test('a headless Play leaves the picture alone', async () => {
  const world = await startWithDrawing();

  await world.playAgain(true);

  expect(world.stage.picture.drawings).toEqual([LINE]);
});

test('after a headless run, the next Play with a screen books again', async () => {
  const world = await startStageWorld();
  await world.playAgain(true);

  await world.playAgain(false);
  world.service.draw(1, LINE);

  expect(world.bookings.map((booking) => booking.at)).toEqual([1]);
});

test('after a headless run, a clicked stack books again', async () => {
  const world = await startStageWorld();
  await world.playAgain(true);

  await world.clickStack();
  world.service.draw(1, LINE);

  expect(world.bookings.map((booking) => booking.at)).toEqual([1]);
});

test('scroll in a headless run moves only its own edges, not the stage on screen', async () => {
  const world = await startStageWorld();
  await world.playAgain(true);

  world.service.scroll(0, { x: 50, y: 0 });

  expect(world.service.edges().left).toBe(-550);
  expect(world.stage.middle).toEqual({ x: 0, y: 0 });
  await world.clickStack();
  expect(world.service.edges().left).toBe(-600);
});

test('a live run still draws once a render made while it runs has finished', async () => {
  const world = await startStageWorld();
  await world.playAgain(false);
  await world.playAgain(true);

  world.render.isOn = false;
  world.service.draw(1, LINE);

  expect(world.bookings.map((booking) => booking.at)).toEqual([1]);
});

test('opening another project takes the grid away', async () => {
  const world = await startWithDrawing();
  world.service.showGrid(0, 'cartesian');
  world.showBooked();

  await world.openProject();

  expect(world.stage.picture.grid).toBe('none');
});

test('opening another project clears the drawing even with "keep drawing" on', async () => {
  const world = await startWithDrawing({ 'stage.keepDrawing': true });

  await world.openProject();

  expect(world.stage.picture.drawings).toEqual([]);
  expect(world.stage.picture.background).toBeUndefined();
  expect(world.stage.picture.sprites.size).toBe(0);
  expect(world.service.edges().left).toBe(-600);
});

test('Play keeps the grid a block showed in the last run of the same project', async () => {
  const world = await startWithDrawing();
  world.service.showGrid(0, 'polar');
  world.showBooked();

  await world.playAgain();

  expect(world.stage.picture.grid).toBe('polar');
});

test('a loop that begins again keeps the picture until its start is due, then clears it', async () => {
  const world = await startWithDrawing();

  world.loopAgain();
  expect(world.stage.picture.drawings).toEqual([LINE]);
  world.service.draw(0, { ...LINE, owner: 'stack-1' });
  world.showBooked();

  expect(world.stage.picture.drawings).toEqual([{ ...LINE, owner: 'stack-1' }]);
  expect(world.stage.picture.background).toBeUndefined();
  expect(world.stage.picture.sprites.size).toBe(0);
});
