// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { StageGridsService, StagePen, StageRowGrid } from '../services';
import { ClearButton, GridButton } from '../stage-buttons';
import { startStageWorld } from './stage-world';

afterEach(cleanup);

const PEN: StagePen = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 5 };
const LINE = { kind: 'line', points: [{ x: 0, y: 0 }], pen: PEN } as const;
const STAFF: StageRowGrid = { rows: [{ y: 0, color: PEN.color, width: 3 }], marks: [] };

async function showGridButton() {
  const world = await startStageWorld();
  world.api.services.get<StageGridsService>('stage.grids').offerGrids({
    heading: () => 'Staffs',
    choices: [{ name: 'music.treble', words: () => 'treble', grid: () => STAFF }],
  });
  render(<GridButton api={world.api} />);
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.grid' }));
  return world;
}

function optionWords(): string[] {
  return screen.getAllByRole('option').map((option) => option.textContent);
}

test("the Grid menu lists the stage's own grids, then the grids other plugins offer", async () => {
  await showGridButton();

  expect(optionWords()).toEqual([
    'stage.show-grid.options.none',
    'stage.show-grid.options.cartesian',
    'stage.show-grid.options.polar',
    'stage.show-grid.options.cartesian-polar',
    'treble',
  ]);
});

test('choosing a grid in the menu shows it at once, while the program is stopped', async () => {
  const world = await showGridButton();

  fireEvent.click(screen.getByRole('option', { name: 'stage.show-grid.options.polar' }));

  expect(world.stage.picture.grid).toBe('polar');
  expect(world.bookings).toEqual([]);
});

test('an offered grid chosen in the menu shows, and the menu ticks it', async () => {
  const world = await showGridButton();

  fireEvent.click(screen.getByRole('option', { name: 'treble' }));
  await Promise.resolve();
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.grid' }));

  expect(world.stage.picture.grid).toBe(STAFF);
  expect(screen.getByRole('option', { name: 'treble' }).getAttribute('aria-selected')).toBe('true');
});

test('a grid chosen in the menu stays when Play starts again', async () => {
  const world = await showGridButton();
  fireEvent.click(screen.getByRole('option', { name: 'stage.show-grid.options.cartesian' }));

  await world.playAgain();

  expect(world.stage.picture.grid).toBe('cartesian');
});

// The question is asked while the program is stopped, unless a test says it runs.
async function showClearButton(isRunning = false) {
  const world = await startStageWorld();
  if (isRunning) world.run.status = 'running';
  world.service.draw(0, LINE);
  world.service.showSprite(0, 'turtle.s1', {
    image: 'turtle.svg',
    at: { x: 10, y: 0 },
    heading: 0,
    size: 40,
    layer: 'actor',
  });
  world.service.showGrid(0, 'cartesian');
  world.showBooked();
  render(<ClearButton api={world.api} />);
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.clear' }));
  return world;
}

test('Clear asks first, and Cancel leaves the stage as it was', async () => {
  const world = await showClearButton();

  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.cancel' }));

  expect(world.stage.picture.drawings).toEqual([LINE]);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('Clear erases the drawing, takes the sprites off and hides the grid', async () => {
  const world = await showClearButton();

  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.clearConfirm' }));

  expect(world.stage.picture.drawings).toEqual([]);
  expect(world.stage.picture.sprites.size).toBe(0);
  expect(world.stage.picture.grid).toBe('none');
});

test('Clear stops a running program first', async () => {
  const world = await showClearButton();
  world.run.status = 'running';

  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.clearConfirm' }));

  expect(world.run.stops).toBe(1);
});

test('while a program runs, the Clear question says the program stops first', async () => {
  await showClearButton(true);

  expect(screen.getByRole('alertdialog').textContent).toContain('stage.buttons.clearStops');
});

test('while the program is stopped, the Clear question does not talk about stopping', async () => {
  await showClearButton();

  expect(screen.getByRole('alertdialog').textContent).not.toContain('stage.buttons.clearStops');
});

test('Clear does not press Stop when the program is already stopped', async () => {
  const world = await showClearButton();

  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.clearConfirm' }));

  expect(world.run.stops).toBe(0);
});

test('Clear tells other plugins the stage was cleared, so they can forget what it showed', async () => {
  const world = await showClearButton();
  const heard: string[] = [];
  world.api.messages.on('stage.cleared', (message) => heard.push(message.name));

  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.clearConfirm' }));
  await Promise.resolve();

  expect(heard).toEqual(['stage.cleared']);
});
