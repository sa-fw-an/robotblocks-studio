// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ClearButton } from '../clear-button';
import type { StagePen } from '../services';
import { startStageWorld } from './stage-world';

afterEach(cleanup);

const PEN: StagePen = { color: { hue: 0, shade: 50, grey: 100 }, translucency: 0, size: 5 };
const LINE = { kind: 'line', points: [{ x: 0, y: 0 }], pen: PEN } as const;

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
