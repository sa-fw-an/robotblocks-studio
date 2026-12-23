// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { useFocusReturn } from '@rbs/plugin-api';
import type { PieceDefinition, PluginApi } from '@rbs/plugin-api';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

// happy-dom lays nothing out, so every toolbar item is 50 px wide, the run buttons 100 px together, and the toolbar `room` px.
const ITEM_WIDTH = 50;
const RUN_WIDTH = 100;
// What a button's words add at the toolbar's end.
const WORDS_WIDTH = 30;
const sizes = { room: 1000, title: ITEM_WIDTH };
const resizeWatchers: FakeResizeObserver[] = [];
const pressed: string[] = [];

class FakeResizeObserver {
  watched: Element[] = [];
  constructor(readonly tell: () => void) {
    resizeWatchers.push(this);
  }
  observe(element: Element): void {
    this.watched.push(element);
  }
  disconnect(): void {}
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function width(
    this: HTMLElement,
  ) {
    if (this.classList.contains('rbs-run')) return RUN_WIDTH;
    if (!this.classList.contains('rbs-space-item')) return 0;
    if (this.childElementCount === 0) return 0;
    if (this.dataset.rbsTarget === 'base.title') return sizes.title;
    const hasWords = this.closest('.rbs-toolbar[data-words="all"] .rbs-toolbar-end') !== null;
    return hasWords ? ITEM_WIDTH + WORDS_WIDTH : ITEM_WIDTH;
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
  resizeWatchers.length = 0;
  sizes.title = ITEM_WIDTH;
  pressed.length = 0;
});

// A piece with `act`: the base draws its button; its view draws only a mark, to show the view stays on the page.
function actPiece(name: string, order: number, icon?: string): PieceDefinition {
  return {
    name,
    space: 'toolbar.end',
    order,
    label: `sea.${name}`,
    icon,
    // The button and the More item both call `act`; it keeps the words its own plugin's api finds.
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
    actPiece('boat', 400, 'compass'),
    actPiece('net', 500),
    pieceWithoutAct('crab', 600),
    actPiece('harbour', 700, 'book'),
  ],
};

async function showToolbar(room: number): Promise<void> {
  sizes.room = room;
  await showWindow({ contents });
}

// Tells the watchers of the element that matches, as the browser does once its size changes.
function tellResized(selector: string): void {
  act(() => {
    for (const watcher of resizeWatchers) {
      if (watcher.watched.some((element) => element.matches(selector))) watcher.tell();
    }
  });
}

function resizeTo(room: number): void {
  sizes.room = room;
  tellResized('.rbs-toolbar');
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

// The end's six buttons take 180 px more with words, and Pause will need 48 px: 500 + 180 + 48 in all.
test('all the words show only when they fit with room for Pause, then Play’s alone, then none', async () => {
  await showToolbar(728);
  const toolbar = screen.getByRole('banner');
  expect(toolbar.dataset.words).toBe('all');

  resizeTo(727);
  expect(toolbar.dataset.words).toBe('play');

  resizeTo(547);
  expect(toolbar.dataset.words).toBeUndefined();
  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
});

test('a title that grows takes the words’ room, without the window changing size', async () => {
  await showToolbar(728);

  sizes.title = ITEM_WIDTH + 1;
  tellResized('[data-rbs-target="base.title"]');

  expect(screen.getByRole('banner').dataset.words).toBe('play');
});

test('at a bigger Text size, Pause needs more room beside the words', async () => {
  await showToolbar(728);
  const toolbar = screen.getByRole('banner');
  document.documentElement.style.fontSize = '20px';
  onTestFinished(() => {
    document.documentElement.style.fontSize = '';
  });

  resizeTo(739);
  expect(toolbar.dataset.words).toBe('play');

  resizeTo(740);
  expect(toolbar.dataset.words).toBe('all');
});

test('the base draws a piece’s toolbar button from its label and icon, and the button calls its act', async () => {
  await showToolbar(500);
  const boat = screen.getByRole('button', { name: 'Boat' });

  fireEvent.click(boat);

  expect(boat.className).toBe('rbs-icon-button');
  expect(boat.querySelector('.rbs-icon-compass')).not.toBeNull();
  expect(pressed).toEqual(['boat: Boat']);
});

test('a piece that draws nothing takes no room, so it pushes no button into More', async () => {
  const quiet: PieceDefinition = {
    name: 'quiet',
    space: 'toolbar.end',
    order: 10,
    label: 'sea.net',
    view: () => null,
  };
  sizes.room = 500;

  await showWindow({ contents: { ...contents, pieces: [...contents.pieces, quiet] } });

  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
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

  resizeTo(1000);

  expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  expect(isMoved('boat')).toBe(false);
});

// A plugin's own "is its dialog open" state, like a tool's: `act` opens it and the view draws the dialog.
function makeDialogState() {
  let isOpen = false;
  const listeners = new Set<() => void>();
  function change(next: boolean): void {
    isOpen = next;
    for (const listener of listeners) listener();
  }
  return {
    read: () => isOpen,
    open: () => {
      change(true);
    },
    close: () => {
      change(false);
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const DIALOG_NAME = 'Tide dialog';
const tideDialog = makeDialogState();

// It takes the focus, Escape closes it, and it gives the focus back to what had it as it opened.
function TideDialog(): ReactNode {
  useFocusReturn();
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.focus();
  }, []);
  return (
    <div
      role="dialog"
      aria-label={DIALOG_NAME}
      tabIndex={-1}
      ref={dialog}
      onKeyDown={(event) => {
        if (event.key === 'Escape') tideDialog.close();
      }}
    />
  );
}

function TideView(): ReactNode {
  const isOpen = useSyncExternalStore(tideDialog.subscribe, tideDialog.read);
  return isOpen ? <TideDialog /> : null;
}

test('a dialog opened from More gives the focus back to More when Escape closes it', async () => {
  sizes.room = 100;
  const tide: PieceDefinition = {
    name: 'tide',
    space: 'toolbar.end',
    order: 500,
    label: 'sea.tide',
    act: tideDialog.open,
    view: TideView,
  };
  await showWindow({ contents: { ...SEA_WITH_PIECES, pieces: [tide] } });

  fireEvent.click(within(openMore()).getByRole('menuitem', { name: 'Tide' }));
  expect(document.activeElement).toBe(screen.getByRole('dialog', { name: DIALOG_NAME }));
  fireEvent.keyDown(screen.getByRole('dialog', { name: DIALOG_NAME }), { key: 'Escape' });

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'More' }));
});
