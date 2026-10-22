// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

function openSettings(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

test('there is no separate app menu: Settings opens on its Project section with the project actions', async () => {
  await showWindow();

  const settings = openSettings();

  expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  expect(within(settings).getByRole('heading', { name: 'Project' })).toBeTruthy();
  const actions = within(settings)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
  expect(actions).toEqual([
    'New project',
    'My projects…',
    'Save to a file',
    'Plugins and presets…',
  ]);
});

test('New project in Settings opens a new, empty project and closes Settings', async () => {
  const { projectStorage, program } = await showWindow();
  await projectStorage.openLastProject();
  const firstId = program.read().id;

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'New project' }));

  await waitFor(async () => {
    expect(await projectStorage.listProjects()).toHaveLength(2);
  });
  expect(program.read().id).not.toBe(firstId);
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('My projects opens over Settings; Escape closes only it and gives focus back', async () => {
  await showWindow();
  const myProjectsButton = within(openSettings()).getByRole('button', { name: 'My projects…' });
  myProjectsButton.focus();

  fireEvent.click(myProjectsButton);
  const dialog = screen.getByRole('dialog', { name: 'My Projects' });
  fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'My Projects' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
  expect(document.activeElement).toBe(myProjectsButton);
});

test('Plugins and presets in Settings closes Settings and opens the plugins screen (09 §5)', async () => {
  const { openedPlugins } = await showWindow();

  fireEvent.click(within(openSettings()).getByRole('button', { name: 'Plugins and presets…' }));

  expect(openedPlugins).toEqual(['plugins']);
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});

test('searching settings leaves the project actions out', async () => {
  await showWindow();
  const settings = openSettings();

  fireEvent.change(within(settings).getByRole('searchbox'), { target: { value: 'theme' } });

  expect(within(settings).queryByRole('button', { name: 'New project' })).toBeNull();
});
