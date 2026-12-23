import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import bottomBlock from '../blocks/bottom';
import heightBlock from '../blocks/height';
import leftBlock from '../blocks/left';
import rightBlock from '../blocks/right';
import scrollBlock from '../blocks/scroll';
import setBackgroundBlock from '../blocks/set-background';
import showGridBlock from '../blocks/show-grid';
import topBlock from '../blocks/top';
import widthBlock from '../blocks/width';
import { makeFakeCtx, runBlock } from './fake-ctx';
import { startStageWorld } from './stage-world';

const RUN_TIME = 2.5;

async function startBlocks() {
  const world = await startStageWorld();
  return { ...world, ctx: makeFakeCtx(world.service, RUN_TIME) };
}

test('background books the colour at the thread’s run time', async () => {
  const world = await startBlocks();

  runBlock(setBackgroundBlock, world.ctx, { color: 40 });

  expect(world.bookings.map((booking) => booking.at)).toEqual([RUN_TIME]);
  world.showBooked();
  expect(world.stage.picture.background).toEqual({ hue: 40, shade: 50, grey: 100 });
});

test('background takes a colour value from the picker', async () => {
  const world = await startBlocks();

  runBlock(setBackgroundBlock, world.ctx, { color: { hue: 0, shade: 0, grey: 0 } });
  world.showBooked();

  expect(world.stage.picture.background).toEqual({ hue: 0, shade: 0, grey: 0 });
});

test('background with something that is not a colour stops with a kind error', async () => {
  const world = await startBlocks();

  expect(() => runBlock(setBackgroundBlock, world.ctx, { color: true })).toThrow(
    new FakeFailure('notAColor', undefined),
  );
  expect(world.bookings).toEqual([]);
});

test('show grid books the grid at the thread’s run time', async () => {
  const world = await startBlocks();

  runBlock(showGridBlock, world.ctx, { grid: 'polar' });

  expect(world.bookings.map((booking) => booking.at)).toEqual([RUN_TIME]);
  world.showBooked();
  expect(world.stage.picture.grid).toBe('polar');
});

test('show grid with an unknown grid stops with a kind error', async () => {
  const world = await startBlocks();

  expect(() => runBlock(showGridBlock, world.ctx, { grid: 'treble' })).toThrow(FakeFailure);
});

test('scroll moves the view by x and y', async () => {
  const world = await startBlocks();

  runBlock(scrollBlock, world.ctx, { x: 100, y: 0 });
  world.showBooked();

  expect(world.stage.picture.middle).toEqual({ x: 100, y: 0 });
});

test('left, right, top and bottom give the edges of the stage', async () => {
  const world = await startBlocks();

  const edges = [leftBlock, rightBlock, topBlock, bottomBlock].map((block) =>
    runBlock(block, world.ctx),
  );

  expect(edges).toEqual([-600, 600, 450, -450]);
});

test('the edges follow a scroll at once', async () => {
  const world = await startBlocks();

  runBlock(scrollBlock, world.ctx, { x: 100, y: 0 });

  expect(runBlock(leftBlock, world.ctx)).toBe(-500);
});

test('width and height give the size of the stage', async () => {
  const world = await startBlocks();

  expect(runBlock(widthBlock, world.ctx)).toBe(1200);
  expect(runBlock(heightBlock, world.ctx)).toBe(900);
});
