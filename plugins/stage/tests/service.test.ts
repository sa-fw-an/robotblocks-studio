import { expect, test, vi } from 'vitest';
import type { StagePen, StageSprite } from '../services';
import { startStageWorld } from './stage-world';

const PEN: StagePen = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 5 };
const LINE = {
  kind: 'line',
  points: [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ],
  pen: PEN,
} as const;
const SPRITE: StageSprite = {
  image: 'turtle.svg',
  at: { x: 0, y: 0 },
  heading: 0,
  size: 40,
  layer: 'actor',
};

test('"Turtle drawings are booked on the clock (not drawn now)": a line is booked at its run time', async () => {
  const world = await startStageWorld();

  world.service.draw(0.5, LINE);

  expect(world.bookings.map((booking) => booking.at)).toEqual([0.5]);
  expect(world.stage.picture.drawings).toEqual([]);
});

test('a booked line is on the stage once the booking is shown', async () => {
  const world = await startStageWorld();
  world.service.draw(0.5, LINE);

  world.showBooked();

  expect(world.stage.picture.drawings).toEqual([LINE]);
});

test('a booked clear empties the drawing but keeps the background', async () => {
  const world = await startStageWorld();
  world.service.setBackground(0, { hue: 40, shade: 50, grey: 100 });
  world.service.draw(0.5, LINE);
  world.service.draw(1, { kind: 'clear' });

  world.showBooked();

  expect(world.stage.picture.drawings).toEqual([]);
  expect(world.stage.picture.background).toEqual({ hue: 40, shade: 50, grey: 100 });
});

test("a clear with an owner takes away only that owner's drawings", async () => {
  const world = await startStageWorld();
  const mine = { ...LINE, owner: 's1' };
  const theirs = { ...LINE, owner: 's2' };
  world.service.draw(0.5, mine);
  world.service.draw(0.5, theirs);
  world.service.draw(1, { kind: 'clear', owner: 's1' });

  world.showBooked();

  expect(world.stage.picture.drawings).toEqual([theirs]);
});

test("a growing line shows apart from the drawing until its owner's next line takes its place", async () => {
  const world = await startStageWorld();
  world.service.draw(0, { ...LINE, owner: 's1', isGrowing: true });
  world.service.draw(0.1, { ...LINE, owner: 's1', isGrowing: true });
  world.showBooked();
  expect(world.stage.picture.drawings).toEqual([]);
  expect([...world.stage.picture.growing.values()]).toHaveLength(1);

  world.service.draw(0.2, { ...LINE, owner: 's1' });
  world.showBooked();

  expect(world.stage.picture.drawings).toEqual([{ ...LINE, owner: 's1' }]);
  expect(world.stage.picture.growing.size).toBe(0);
});

test('Stop drops a line still growing, so the picture shows only what was drawn', async () => {
  const world = await startStageWorld();
  world.service.draw(0, { ...LINE, owner: 's1', isGrowing: true });
  world.showBooked();

  world.pressStop();

  expect(world.stage.picture.growing.size).toBe(0);
});

test('sprites are shown and hidden at their booked times, by id', async () => {
  const world = await startStageWorld();

  world.service.showSprite(0.25, 'stack-1', SPRITE);
  world.service.hideSprite(2, 'stack-1');

  expect(world.bookings.map((booking) => booking.at)).toEqual([0.25, 2]);
  world.bookings[0]?.show();
  expect(world.stage.picture.sprites.get('stack-1')).toEqual(SPRITE);
  world.bookings[1]?.show();
  expect(world.stage.picture.sprites.size).toBe(0);
});

test('the edges are half the stage each way from the middle', async () => {
  const world = await startStageWorld();

  expect(world.service.edges()).toEqual({ left: -600, right: 600, top: 450, bottom: -450 });
});

test('scrolling moves the edges at once, and the picture when the booking is due', async () => {
  const world = await startStageWorld();

  world.service.scroll(1, { x: 100, y: -50 });

  expect(world.service.edges()).toEqual({ left: -500, right: 700, top: 400, bottom: -500 });
  expect(world.stage.picture.middle).toEqual({ x: 0, y: 0 });
  world.showBooked();
  expect(world.stage.picture.middle).toEqual({ x: 100, y: -50 });
});

test('the background and grid are booked at their run times', async () => {
  const world = await startStageWorld();

  world.service.setBackground(1.5, { hue: 90, shade: 50, grey: 100 });
  world.service.showGrid(3, 'polar');

  expect(world.bookings.map((booking) => booking.at)).toEqual([1.5, 3]);
  world.showBooked();
  expect(world.stage.picture.grid).toBe('polar');
});

test('a headless run books nothing', async () => {
  const world = await startStageWorld();
  await world.playAgain(true);

  world.service.draw(0.5, LINE);
  world.service.showSprite(0.5, 'stack-1', SPRITE);
  world.service.setBackground(0.5, { hue: 0, shade: 0, grey: 0 });

  expect(world.bookings).toEqual([]);
});

test('a headless render records every picture change as data, and books nothing', async () => {
  const world = await startStageWorld();
  await world.playAgain(true);
  world.render.isOn = true;
  const black = { hue: 0, shade: 0, grey: 0 };

  world.service.draw(0.5, LINE);
  world.service.showSprite(0.5, 'stack-1', SPRITE);
  world.service.hideSprite(1, 'stack-1');
  world.service.setBackground(1, black);
  world.service.showGrid(1, 'polar');
  world.service.scroll(2, { x: 10, y: 0 });

  expect(world.bookings).toEqual([]);
  expect(world.render.recorded).toEqual([
    { name: 'stage.drawing', runTime: 0.5, data: LINE },
    { name: 'stage.sprite', runTime: 0.5, data: { id: 'stack-1', sprite: SPRITE } },
    { name: 'stage.spriteHidden', runTime: 1, data: { id: 'stack-1' } },
    { name: 'stage.background', runTime: 1, data: black },
    { name: 'stage.grid', runTime: 1, data: 'polar' },
    { name: 'stage.scroll', runTime: 2, data: { x: 10, y: 0 } },
  ]);
});

test('the service reads colours the same way the colour slot does', async () => {
  const world = await startStageWorld();

  expect(world.service.readColor(20)).toEqual({ hue: 20, shade: 50, grey: 100 });
  expect(world.service.readColor('not a colour')).toBeUndefined();
});

test('the service gives the screen red, green and blue of a colour, as the stage paints it', async () => {
  const world = await startStageWorld();

  expect(world.service.colorToRgb({ hue: 0, shade: 100, grey: 0 })).toEqual({
    red: 255,
    green: 255,
    blue: 255,
  });
});

test('a run says once that it has drawn, and a clear or a turtle alone is not a drawing', async () => {
  const world = await startStageWorld();
  const heard = vi.fn();
  world.api.messages.on('stage.drew', heard);

  world.service.draw(0, { kind: 'clear' });
  world.service.showSprite(0, 'turtle.s1', SPRITE);
  world.showBooked();
  await Promise.resolve();
  expect(heard).not.toHaveBeenCalled();

  world.service.draw(0.5, LINE);
  world.service.draw(1, LINE);
  world.showBooked();
  await Promise.resolve();
  expect(heard).toHaveBeenCalledTimes(1);
});
