// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { StageGridsService, StageRowGrid, StageViewMenuService } from '../services';
import { ViewMenu } from '../view-menu';
import { startStageWorld } from './stage-world';

afterEach(cleanup);

const STAFF: StageRowGrid = {
  rows: [{ y: 0, color: { hue: 0, shade: 50, grey: 100 }, width: 3 }],
  marks: [],
};

async function showViewMenu(isWrapOn = { value: true }) {
  const world = await startStageWorld();
  world.api.services.get<StageViewMenuService>('stage.viewMenu').offerSwitch({
    name: 'turtle.wrap',
    words: () => 'Wrap',
    isOn: () => isWrapOn.value,
    press: () => {
      isWrapOn.value = !isWrapOn.value;
    },
  });
  world.api.services.get<StageGridsService>('stage.grids').offerGrids({
    heading: () => 'Staffs',
    choices: [{ name: 'music.treble', words: () => 'treble', grid: () => STAFF }],
  });
  render(<ViewMenu api={world.api} />);
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.view' }));
  return world;
}

function gridWords(): string[] {
  return screen.getAllByRole('menuitemradio').map((option) => option.textContent);
}

test("the View menu lists the stage's own grids, then the grids other plugins offer", async () => {
  await showViewMenu();

  expect(gridWords()).toEqual([
    'stage.show-grid.options.none',
    'stage.show-grid.options.cartesian',
    'stage.show-grid.options.polar',
    'stage.show-grid.options.cartesian-polar',
    'treble',
  ]);
});

test('choosing a grid in the menu shows it at once, while the program is stopped', async () => {
  const world = await showViewMenu();

  fireEvent.click(screen.getByRole('menuitemradio', { name: 'stage.show-grid.options.polar' }));

  expect(world.stage.picture.grid).toBe('polar');
  expect(world.bookings).toEqual([]);
});

test('an offered grid chosen in the menu shows, and the menu ticks it', async () => {
  const world = await showViewMenu();

  fireEvent.click(screen.getByRole('menuitemradio', { name: 'treble' }));
  await Promise.resolve();
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.view' }));

  expect(world.stage.picture.grid).toBe(STAFF);
  expect(screen.getByRole('menuitemradio', { name: 'treble' }).getAttribute('aria-checked')).toBe(
    'true',
  );
});

test('a grid chosen in the menu stays when Play starts again', async () => {
  const world = await showViewMenu();
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'stage.show-grid.options.cartesian' }));

  await world.playAgain();

  expect(world.stage.picture.grid).toBe('cartesian');
});

test('a switch another plugin offers comes first in the View menu, ticked while it is on', async () => {
  const isWrapOn = { value: true };
  const world = await showViewMenu(isWrapOn);
  const wrap = screen.getByRole('menuitemcheckbox', { name: 'Wrap' });
  expect(screen.getByRole('menu').querySelector('button')).toBe(wrap);
  expect(wrap.getAttribute('aria-checked')).toBe('true');

  fireEvent.click(wrap);
  await act(world.changeProject);
  fireEvent.click(screen.getByRole('button', { name: 'stage.buttons.view' }));

  expect(isWrapOn.value).toBe(false);
  const again = screen.getByRole('menuitemcheckbox', { name: 'Wrap' });
  expect(again.getAttribute('aria-checked')).toBe('false');
});
