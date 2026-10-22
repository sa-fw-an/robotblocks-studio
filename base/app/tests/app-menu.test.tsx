// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeAnnouncer, makeFindText } from '../src/index';
import { AppMenu } from '../src/window/AppMenu';
import { startStorage } from './storage-base';

const findText = makeFindText({}, english);

afterEach(cleanup);

async function showMenu(openPlugins = () => undefined) {
  const started = await startStorage();
  await started.storage.openLastProject();
  render(
    <AppMenu
      storage={started.storage}
      findText={findText}
      announcer={makeAnnouncer()}
      openPlugins={openPlugins}
    />,
  );
  return started;
}

test('New project in the app menu opens a new, empty project', async () => {
  const { storage, program } = await showMenu();
  const firstId = program.read().id;

  fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'New project' }));

  await waitFor(async () => {
    expect(await storage.listProjects()).toHaveLength(2);
  });
  expect(program.read().id).not.toBe(firstId);
});

test('My projects opens as a dialog, and Escape closes it and gives focus back', async () => {
  await showMenu();
  const menuButton = screen.getByRole('button', { name: 'Menu' });
  menuButton.focus();

  fireEvent.click(menuButton);
  fireEvent.click(screen.getByRole('menuitem', { name: 'My projects…' }));
  const dialog = screen.getByRole('dialog', { name: 'My Projects' });
  const wasLeftForOthers = fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(wasLeftForOthers).toBe(false);
  expect(screen.queryByRole('dialog', { name: 'My Projects' })).toBeNull();
  expect(document.activeElement).toBe(menuButton);
});

test('Keyboard shortcuts in the app menu lists the keys in groups, in a dialog that takes focus', async () => {
  await showMenu();

  fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Keyboard shortcuts' }));

  const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  const blocks = within(dialog).getByRole('table', { name: 'Blocks' });
  expect(within(blocks).getByRole('row', { name: 'Alt + arrow keys Move the view' })).toBeDefined();
  expect(within(dialog).getAllByRole('table')).toHaveLength(3);
  expect(document.activeElement).toBe(dialog);
});

test('Plugins and presets in the app menu opens the plugins screen (09 §5)', async () => {
  let openCount = 0;
  await showMenu(() => {
    openCount += 1;
  });

  fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Plugins and presets…' }));

  expect(openCount).toBe(1);
});
