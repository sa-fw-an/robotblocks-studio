// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SEA_WITH_PIECES, Words } from './sea-pieces';
import { showWindow } from './window-setup';

afterEach(cleanup);

function openHelpMenu(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  return screen.getByRole('menu', { name: 'Help' });
}

// The sea plugin's harbour piece sits at 850 too, so it comes after the base's Help, as a tie gives the base first place.
test('the Help button sits at order 850 in the toolbar end, ahead of Settings', async () => {
  await showWindow();

  const toolbar = screen.getByRole('banner', { name: 'Toolbar' });
  const endItems = [
    ...toolbar.querySelectorAll<HTMLElement>('.rbs-toolbar-end > [data-rbs-target]'),
  ];
  const targets = endItems.map((item) => item.dataset.rbsTarget);
  expect(targets.slice(-3)).toEqual(['base.help', 'sea.harbour', 'base.settings']);
});

test('the Help button opens the Help menu, and a second press closes it', async () => {
  await showWindow();

  const menu = openHelpMenu();
  expect(within(menu).getByRole('menuitem', { name: 'Keyboard shortcuts' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Help' }).getAttribute('aria-expanded')).toBe('true');

  fireEvent.pointerDown(screen.getByRole('button', { name: 'Help' }));
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  expect(screen.queryByRole('menu', { name: 'Help' })).toBeNull();
});

test('moving the focus out of the menu closes it, and the focus stays where it went', async () => {
  await showWindow();
  openHelpMenu();
  const settings = screen.getByRole('button', { name: 'Settings' });

  act(() => {
    settings.focus();
  });

  expect(screen.queryByRole('menu', { name: 'Help' })).toBeNull();
  expect(document.activeElement).toBe(settings);
});

test('Help ▸ Keyboard shortcuts opens the list of keys, and closing it gives focus back to Help', async () => {
  await showWindow();

  fireEvent.click(within(openHelpMenu()).getByRole('menuitem', { name: 'Keyboard shortcuts' }));
  const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  expect(within(dialog).getByRole('row', { name: /Redo/ })).toBeTruthy();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Close keyboard shortcuts' }));
  expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Help' }));
});

test('Help ▸ Block help shows the editor’s list of blocks in a dialog', async () => {
  await showWindow();

  const menu = openHelpMenu();
  const items = within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent);
  expect(items).toEqual(['Guide', 'Block help', 'Keyboard shortcuts', 'About']);

  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Block help' }));
  const dialog = screen.getByRole('dialog', { name: 'Block help' });
  expect(within(dialog).getByText("every block's help")).toBeTruthy();
});

test('Help ▸ About shows the app version the join hands over, and the licence in plain words', async () => {
  await showWindow();

  fireEvent.click(within(openHelpMenu()).getByRole('menuitem', { name: 'About' }));
  const dialog = screen.getByRole('dialog', { name: 'About RobotBlocks Studio' });
  expect(within(dialog).getByText('Version 4.5.6')).toBeTruthy();
  expect(within(dialog).getByText(/AGPL-3\.0-or-later/)).toBeTruthy();
  expect(within(dialog).getByText(/In plain words/)).toBeTruthy();
  expect(within(dialog).getByText(/NOTICE\.md/)).toBeTruthy();
});

test("a plugin's help.menu piece comes first in the Help menu, and picking it calls its act with its own api", async () => {
  const act = vi.fn();
  const tide = { name: 'tide', space: 'help.menu', order: 0, label: 'sea.tide', act } as const;
  await showWindow({ contents: { ...SEA_WITH_PIECES, pieces: [tide] } });

  const items = within(openHelpMenu()).getAllByRole('menuitem');
  expect(items.map((item) => item.textContent)).toEqual([
    'Tide',
    'Guide',
    'Block help',
    'Keyboard shortcuts',
    'About',
  ]);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Tide' }));

  expect(act).toHaveBeenCalledOnce();
  expect(screen.queryByRole('menu', { name: 'Help' })).toBeNull();
});

test('a help.menu piece draws its view beside Help, like a dialog its item opens, but no button', async () => {
  const tide = {
    name: 'tide',
    space: 'help.menu',
    order: 0,
    label: 'sea.tide',
    act: () => undefined,
    view: () => <Words text="The tide is in" />,
  } as const;
  await showWindow({ contents: { ...SEA_WITH_PIECES, pieces: [tide] } });

  expect(screen.getByText('The tide is in')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tide' })).toBeNull();
});

test('End goes to the last item, the arrows wrap round, and neither moves the page', async () => {
  await showWindow();
  const items = within(openHelpMenu()).getAllByRole('menuitem');
  const press = (key: string) =>
    fireEvent.keyDown(document.activeElement ?? document.body, { key });

  const isEndLeftForThePage = press('End');
  expect(document.activeElement).toBe(items.at(-1));
  const isArrowLeftForThePage = press('ArrowDown');

  expect(document.activeElement).toBe(items[0]);
  expect([isEndLeftForThePage, isArrowLeftForThePage]).toEqual([false, false]);
});
