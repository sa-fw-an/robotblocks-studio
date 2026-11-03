// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { PieceDefinition, PieceSpace, PluginApi } from '@rbs/plugin-api';
import { SEA_WITH_PIECES, showWindow } from './window-setup';

// happy-dom lays nothing out, so every toolbar item is 50 px wide, the run tray 100 px, and the toolbar `room` px.
const ITEM_WIDTH = 50;
const RUN_WIDTH = 100;
const sizes = { room: 1000 };
const resizeListeners: (() => void)[] = [];
const pressed: string[] = [];

class FakeResizeObserver {
  constructor(listener: () => void) {
    resizeListeners.push(listener);
  }
  observe(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function width(
    this: HTMLElement,
  ) {
    if (this.classList.contains('rbs-run')) return RUN_WIDTH;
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
  resizeListeners.length = 0;
  pressed.length = 0;
});

// A piece with `act`: the base draws its button; its view draws only a mark, to show the view stays on the page.
function actPiece(name: string, space: PieceSpace, order: number, icon?: string): PieceDefinition {
  return {
    name,
    space,
    order,
    label: `sea.${name}`,
    icon,
    // The button and the More item both call `act`; it notes the words its own plugin's api finds.
    act: (api: PluginApi) => pressed.push(`${name}: ${api.text.find(name)}`),
    view: () => <span data-view={name} />,
  };
}

// A piece with no `act` draws its own button, and has no way to be pressed from More, so it never moves.
function pieceWithoutAct(name: string, order: number): PieceDefinition {
  return {
    name,
    space: 'toolbar.end',
    order,
    label: `sea.${name}`,
    view: () => <button type="button">{name}</button>,
  };
}

// The base's title, undo and redo, Help and Settings take 200 px; with the tray and crab, 350 px never move.
const contents = {
  ...SEA_WITH_PIECES,
  pieces: [
    actPiece('boat', 'toolbar.start', 400, 'compass'),
    actPiece('net', 'toolbar.end', 500),
    pieceWithoutAct('crab', 600),
    actPiece('harbour', 'toolbar.end', 700, 'book'),
  ],
};

async function showToolbar(room: number): Promise<void> {
  sizes.room = room;
  await showWindow({ contents });
}

// A moved piece has no toolbar button, so its item is marked moved and holds only its view.
function isMoved(name: string): boolean {
  const item = document.querySelector(`[data-rbs-target="sea.${name}"]`);
  return item?.hasAttribute('data-moved') ?? false;
}

function openMore(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  return screen.getByRole('menu', { name: 'More' });
}

test('when every piece fits there is no More button', async () => {
  await showToolbar(500);

  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(isMoved('harbour')).toBe(false);
});

test('the base draws a piece’s toolbar button from its label and icon, and the button calls its act', async () => {
  await showToolbar(500);
  const boat = screen.getByRole('button', { name: 'Boat' });

  fireEvent.click(boat);

  expect(boat.className).toBe('rbs-icon-button');
  expect(boat.querySelector('.rbs-icon-compass')).not.toBeNull();
  expect(pressed).toEqual(['boat: Boat']);
});

test('pieces that don’t fit move into More, the highest order first', async () => {
  // All shown takes 500 px; without harbour and with More, 494 px.
  await showToolbar(499);

  const items = within(openMore()).getAllByRole('menuitem');
  expect(items.map((item) => item.textContent)).toEqual(['Harbour']);
  expect(isMoved('harbour')).toBe(true);
  expect(isMoved('net')).toBe(false);
});

test('a moved piece’s button is not drawn, but its view stays on the page', async () => {
  await showToolbar(499);

  expect(screen.queryByRole('button', { name: 'Harbour' })).toBeNull();
  expect(document.querySelector('[data-view="harbour"]')).not.toBeNull();
});

test('a moved piece shows its label and icon in More, or the plugin icon when it names none', async () => {
  await showToolbar(100);

  const menu = openMore();
  const boat = within(menu).getByRole('menuitem', { name: 'Boat' });
  expect(boat.querySelector('.rbs-icon-compass')).not.toBeNull();
  const net = within(menu).getByRole('menuitem', { name: 'Net' });
  expect(net.querySelector('.rbs-icon-puzzle')).not.toBeNull();
});

test('picking a piece in More calls its act with its own plugin’s api, as its button does', async () => {
  await showToolbar(100);

  fireEvent.click(within(openMore()).getByRole('menuitem', { name: 'Harbour' }));

  expect(pressed).toEqual(['harbour: Harbour']);
});

test('a piece with no act stays in the toolbar even when it doesn’t fit', async () => {
  await showToolbar(100);

  const items = within(openMore()).getAllByRole('menuitem');
  expect(items.map((item) => item.textContent)).not.toContain('Crab');
  expect(isMoved('crab')).toBe(false);
  expect(screen.getByRole('button', { name: 'crab' })).toBeDefined();
});

test('the base’s own buttons never move into More', async () => {
  await showToolbar(100);

  const items = within(openMore()).getAllByRole('menuitem');
  expect(items.map((item) => item.textContent)).toEqual(['Boat', 'Net', 'Harbour']);
  expect(screen.getByRole('button', { name: 'Help' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
});

test('a wider toolbar brings the moved pieces back and More goes away', async () => {
  await showToolbar(100);

  sizes.room = 1000;
  act(() => {
    for (const listener of resizeListeners) listener();
  });

  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(isMoved('boat')).toBe(false);
});
