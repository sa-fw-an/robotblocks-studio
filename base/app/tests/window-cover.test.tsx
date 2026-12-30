// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { addStart, SEA_WITH_PIECES } from './sea-pieces';
import { showWindow } from './window-setup';

afterEach(cleanup);

// Home changes the address, so each test starts at the plain one.
beforeEach(() => {
  history.replaceState(null, '', '/');
});

const NET_TOOL = {
  name: 'net',
  title: 'sea.net',
  minWidth: 200,
  minHeight: 100,
  view: () => null,
} as const;
const SEA_WITH_TOOL = { ...SEA_WITH_PIECES, tools: [NET_TOOL] };

function openSettings(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

function openAbout(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'About' }));
  return screen.getByRole('dialog', { name: 'About RobotBlocks Studio' });
}

function openHome(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));
  return screen.getByRole('dialog', { name: 'Welcome back' });
}

const COVERS = [
  { name: 'Home', open: openHome },
  { name: 'Settings', open: openSettings },
  { name: 'About', open: openAbout },
];

for (const cover of COVERS) {
  test(`${cover.name} blocks the window behind it until it closes`, async () => {
    await showWindow();
    const toolbar = screen.getByRole('banner');

    const dialog = cover.open();

    expect(toolbar.closest('[inert]')).not.toBeNull();
    expect(dialog.closest('[inert]')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Close/ }));
    expect(toolbar.closest('[inert]')).toBeNull();
  });

  test(`Undo and Play wait while ${cover.name} is open`, async () => {
    const { project, calls } = await showWindow();
    project.apply(addStart('b1'));
    cover.open();

    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: ' ' });

    expect(project.read().blocks.b1).toBeDefined();
    expect(calls.map((call) => call[0])).not.toContain('play');
  });

  test(`Escape closes ${cover.name} after a press on the dim dropped the focus`, async () => {
    await showWindow();
    cover.open();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
  });
}

// A box that Escape closes may be gone, and the focus with it, before the page hears the key.
test('Escape that a part of the dialog already used leaves the dialog open', async () => {
  await showWindow();
  const dialog = openAbout();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  escape.preventDefault();

  act(() => {
    document.body.dispatchEvent(escape);
  });

  expect(dialog.isConnected).toBe(true);
});

test('a bookmark of Examples opens it over Home, and only Home is blocked', async () => {
  history.replaceState(null, '', '/#examples');

  await showWindow({ isHomeAtStart: true });

  const examples = screen.getByRole('dialog', { name: 'Examples' });
  expect(examples.closest('[inert]')).toBeNull();
  const home = screen.getByRole('dialog', { name: 'Welcome back' });
  expect(home.closest('[inert]')).not.toBeNull();
});

test('a tool window leaves the window behind it working', async () => {
  const { toolStore } = await showWindow({ contents: SEA_WITH_TOOL });

  act(() => {
    toolStore.open('sea.net');
  });

  expect(screen.getByRole('dialog', { name: 'Net' })).toBeTruthy();
  expect(screen.getByRole('banner').closest('[inert]')).toBeNull();
});

test('a dialog that fails to draw closes, says so, and leaves the window working', async () => {
  // React also writes the error to the console, as it should.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  // happy-dom has no reportError. A browser sends the error to the page like this.
  vi.stubGlobal('reportError', (error: unknown) => {
    window.dispatchEvent(new ErrorEvent('error', { error }));
  });
  const { kernel, notifications } = await showWindow();
  // Privacy asks for the plugins' words only once it is open.
  vi.spyOn(kernel.registry.privacy, 'get').mockImplementation(() => {
    throw new Error('lost');
  });

  fireEvent.click(within(openAbout()).getByRole('button', { name: 'Read about privacy' }));

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('banner').closest('[inert]')).toBeNull();
  expect(notifications.read()).toMatchObject([{ kind: 'error' }]);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
