// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { PieceDefinition } from '@rbs/plugin-api';
import { SEA_WITH_PIECES, Words } from './sea-pieces';
import { fakePhoneScreen } from './window-fakes';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function addButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Add' });
}

// A press gives a button the focus in a browser, but not in happy-dom.
function openAddMenu(): HTMLElement {
  addButton().focus();
  fireEvent.click(addButton());
  return screen.getByRole('menu', { name: 'Add' });
}

function netPiece(act: () => void): PieceDefinition {
  return {
    name: 'net',
    space: 'add.menu',
    order: 0,
    label: 'sea.net',
    act,
    view: () => <Words text="The net is ready" />,
  };
}

test('Add opens a menu of more blocks, more tools and the plugins’ own items', async () => {
  const act = vi.fn();
  await showWindow({ contents: { ...SEA_WITH_PIECES, pieces: [netPiece(act)] } });
  expect(addButton().getAttribute('aria-haspopup')).toBe('menu');
  expect(addButton().getAttribute('aria-expanded')).toBe('false');

  const items = within(openAddMenu()).getAllByRole('menuitem');
  expect(addButton().getAttribute('aria-expanded')).toBe('true');
  expect(items.map((item) => item.textContent)).toEqual(['More blocks', 'More tools', 'Net']);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Net' }));

  expect(act).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(addButton());
});

test('an add.menu piece’s view stays on the page while the menu is closed, with no button of its own', async () => {
  await showWindow({
    contents: { ...SEA_WITH_PIECES, pieces: [netPiece(() => undefined)] },
  });

  expect(screen.getByText('The net is ready')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Net' })).toBeNull();
});

for (const view of ['More blocks', 'More tools']) {
  test(`${view} shows in the side panel, and marks Add in the rail`, async () => {
    await showWindow();

    fireEvent.click(within(openAddMenu()).getByRole('menuitem', { name: view }));

    const panel = screen.getByRole('region', { name: 'Side panel' });
    expect(within(panel).getByRole('heading', { name: view })).toBeTruthy();
    expect(addButton().getAttribute('aria-current')).toBe('true');
  });
}

test('Escape closes the Add menu and gives the focus back to Add', async () => {
  await showWindow();

  fireEvent.keyDown(openAddMenu(), { key: 'Escape' });

  expect(screen.queryByRole('menu', { name: 'Add' })).toBeNull();
  expect(document.activeElement).toBe(addButton());
});

test('on a phone Add is in the Tools tab, and More blocks opens Settings at its blocks', async () => {
  fakePhoneScreen();
  const scrolledTo: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function keep(this: Element) {
    scrolledTo.push(this);
  });
  await showWindow();
  fireEvent.click(screen.getByRole('tab', { name: 'Tools' }));

  fireEvent.click(within(openAddMenu()).getByRole('menuitem', { name: 'More blocks' }));

  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(
    within(settings).getByRole('heading', { name: 'Blocks and tools', level: 3 }),
  ).toBeTruthy();
  expect(scrolledTo.map((element) => element.getAttribute('data-plugin-group'))).toEqual([
    'blocks',
  ]);
});
