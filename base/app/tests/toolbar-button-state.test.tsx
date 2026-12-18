// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PieceButtonState, PieceDefinition } from '@rbs/plugin-api';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

// happy-dom lays nothing out, so every toolbar item is 50 px wide and the toolbar `room` px.
const ITEM_WIDTH = 50;
const sizes = { room: 1000 };
const pressed: string[] = [];
// The `show` the base handed the piece's `watchButton`, and how many times it stopped watching.
const watching: { show: (state: PieceButtonState) => void; stops: number } = {
  show: () => undefined,
  stops: 0,
};

class FakeResizeObserver {
  observe(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function width(
    this: HTMLElement,
  ) {
    return this.classList.contains('rbs-space-item') ? ITEM_WIDTH : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function width(
    this: HTMLElement,
  ) {
    return this.classList.contains('rbs-toolbar') ? sizes.room : 0;
  });
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  pressed.length = 0;
  watching.stops = 0;
  sizes.room = 1000;
});

// A piece whose plugin says how its button shows, like one that needs a server.
const globe: PieceDefinition = {
  name: 'boat',
  space: 'toolbar.end',
  order: 400,
  label: 'sea.boat',
  icon: 'compass',
  act: () => pressed.push('boat'),
  watchButton: (_api, show) => {
    watching.show = show;
    return () => {
      watching.stops += 1;
    };
  },
};

async function showToolbar(): Promise<void> {
  await showWindow({ contents: { ...SEA_WITH_PIECES, pieces: [globe] } });
}

function showState(state: PieceButtonState): void {
  act(() => {
    watching.show(state);
  });
}

test('a watched button is ready until its plugin says otherwise', async () => {
  await showToolbar();

  fireEvent.click(screen.getByRole('button', { name: 'Boat' }));

  expect(pressed).toEqual(['boat']);
});

test('a hidden button is not drawn', async () => {
  await showToolbar();

  showState({ kind: 'hidden' });

  expect(screen.queryByRole('button', { name: 'Boat' })).toBeNull();
});

test('a greyed button says why, and pressing it does nothing', async () => {
  await showToolbar();

  showState({ kind: 'greyed', why: 'The server does not answer.' });
  const boat = screen.getByRole('button', { name: 'Boat' });
  fireEvent.click(boat);

  expect(boat.getAttribute('aria-disabled')).toBe('true');
  expect(boat.getAttribute('aria-description')).toBe('The server does not answer.');
  expect(boat.dataset.tip).toBe('Boat: The server does not answer.');
  expect(pressed).toEqual([]);
});

test('a button comes back when its plugin says it is ready again', async () => {
  await showToolbar();

  showState({ kind: 'hidden' });
  showState({ kind: 'ready' });

  expect(screen.getByRole('button', { name: 'Boat' })).toBeDefined();
});

test('a greyed button stays in the toolbar and never moves into More', async () => {
  sizes.room = 100;
  await showToolbar();

  showState({ kind: 'greyed', why: 'Off' });

  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Boat' })).toBeDefined();
});

test('a ready button that does not fit moves into More', async () => {
  sizes.room = 100;
  await showToolbar();

  fireEvent.click(screen.getByRole('button', { name: 'More' }));

  const menu = screen.getByRole('menu', { name: 'More' });
  expect(within(menu).getByRole('menuitem', { name: 'Boat' })).toBeDefined();
});

test('the watching stops when the window goes', async () => {
  await showToolbar();

  cleanup();

  expect(watching.stops).toBe(1);
});
