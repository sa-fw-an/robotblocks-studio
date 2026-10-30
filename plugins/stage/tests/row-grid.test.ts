// @vitest-environment happy-dom
import type { Booking } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { paintBackdrop } from '../paint-backdrop';
import type { StageGridsService, StagePictureService, StageRowGrid } from '../services';
import { makeFakeContext } from './fake-context';
import { startStageWorld } from './stage-world';

const WHITE = { hue: 0, shade: 100, grey: 0 };
const BLACK = { hue: 0, shade: 0, grey: 0 };
const GRID: StageRowGrid = {
  rows: [
    { y: 25, color: BLACK, width: 3 },
    { y: 50, color: BLACK, width: 3 },
  ],
  marks: [
    { kind: 'box', edge: 'left', at: { x: 10, y: 25 }, width: 20, height: 10, color: WHITE },
    { kind: 'text', edge: 'left', at: { x: 6, y: 21 }, text: 'E', size: 10, color: BLACK },
    { kind: 'text', edge: 'right', at: { x: -6, y: 21 }, text: '-12.5', size: 10, color: BLACK },
    { kind: 'shape', edge: 'left', path: 'M 0 0 L 10 0 L 10 10 Z', color: BLACK },
  ],
};

// Path2D is a browser drawing type that happy-dom lacks; the fake keeps the path data it was given.
class FakePath2D {
  constructor(readonly path: string) {}
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function paintGrid(middle = { x: 0, y: 0 }) {
  vi.stubGlobal('Path2D', FakePath2D);
  const context = makeFakeContext();
  const fill = vi.fn();
  context.fill = fill;
  paintBackdrop({ context, width: 1200, height: 900, middle }, WHITE, GRID);
  return { calls: context.calls, fill, context };
}

test('a row grid draws each row as a line across the whole view', () => {
  const { calls } = paintGrid({ x: 100, y: 0 });

  expect(calls).toContain('moveTo(-500, 25)');
  expect(calls).toContain('lineTo(700, 25)');
  expect(calls).toContain('lineTo(700, 50)');
});

test('marks are held to their edge of the view, even after a scroll', () => {
  const { calls } = paintGrid({ x: 100, y: 0 });

  expect(calls).toContain('translate(-500, 0)');
  expect(calls).toContain('translate(700, 0)');
  expect(calls).toContain('fillRect(0, 20, 20, 10)');
});

test('grid words are written left to right, so a minus sign stays in front on an RTL page', () => {
  const { calls, context } = paintGrid();

  expect(calls).toContain('fillText(-12.5, 0, 0)');
  expect(context.direction).toBe('ltr');
});

test('a shape is filled from its path data', () => {
  const { fill } = paintGrid();

  expect(fill).toHaveBeenCalledWith(new FakePath2D('M 0 0 L 10 0 L 10 10 Z'));
});

test('the row grid service books the grid at its run time, and show grid puts a stage grid back', async () => {
  const world = await startStageWorld();
  const grids = world.api.services.get<StageGridsService>('stage.grids');

  grids.showRowGrid(2, GRID);
  expect(world.bookings.map((booking) => booking.at)).toEqual([2]);
  world.showBooked();
  expect(world.stage.picture.grid).toEqual(GRID);

  world.service.showGrid(3, 'none');
  world.showBooked();
  expect(world.stage.picture.grid).toBe('none');
});

test('a render records the row grid, and the exported picture ends with it', async () => {
  const world = await startStageWorld();
  await world.playAgain(true);
  world.render.isOn = true;

  world.api.services.get<StageGridsService>('stage.grids').showRowGrid(1, GRID);

  const recorded: Booking[] = world.render.recorded;
  const pictures = world.api.services.get<StagePictureService>('stage.picture');
  expect(recorded).toEqual([{ name: 'stage.rowGrid', runTime: 1, data: GRID }]);
  expect(pictures.pictureAfter(recorded).grid).toEqual(GRID);
});
