// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

// Opens a stored project called "Song", presses its title and finds the name box in the project menu.
async function startRenaming() {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  await shown.projectStorage.renameProject(shown.program.read().id, 'Song');
  const title = await screen.findByRole('button', { name: 'Song, project menu' });
  fireEvent.click(title);
  const field = screen.getByRole('textbox', { name: 'Project name' });
  return { ...shown, title, field };
}

async function storedTitle(shown: Awaited<ReturnType<typeof startRenaming>>): Promise<string> {
  const [stored] = await shown.projectStorage.listProjects();
  return stored?.title ?? '';
}

test('pressing the title opens the project menu with the name in its box, focused', async () => {
  const { field } = await startRenaming();

  expect(screen.getByRole('dialog', { name: 'Project' })).toBeTruthy();
  expect(field).toHaveProperty('value', 'Song');
  expect(document.activeElement).toBe(field);
});

test('Enter saves the new name, trimmed, closes the menu and gives the focus back to the title', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: '  Rain song  ' } });
  fireEvent.keyDown(shown.field, { key: 'Enter' });

  expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull();
  expect(await screen.findByRole('button', { name: 'Rain song, project menu' })).toBe(
    document.activeElement,
  );
  await waitFor(() => {
    expect(shown.program.read().title).toBe('Rain song');
  });
  expect(await storedTitle(shown)).toBe('Rain song');
});

test('Enter is used up by the name box, so it does not press the title again', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'Rain song' } });
  const isNotUsedUp = fireEvent.keyDown(shown.field, { key: 'Enter' });

  expect(isNotUsedUp).toBe(false);
});

test('Escape keeps the old name, closes the menu and gives the focus back to the title', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'Rain song' } });
  fireEvent.keyDown(shown.field, { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'Project' })).toBeNull();
  expect(document.activeElement).toBe(shown.title);
  expect(shown.program.read().title).toBe('Song');
});

test('a name of only spaces keeps the old name', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: '   ' } });
  fireEvent.keyDown(shown.field, { key: 'Enter' });

  expect(screen.getByRole('button', { name: 'Song, project menu' })).toBeTruthy();
  expect(shown.program.read().title).toBe('Song');
});

test('an untitled project is named "Untitled project" on its title, and its name box starts empty', async () => {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();

  fireEvent.click(screen.getByRole('button', { name: 'Untitled project, project menu' }));

  expect(screen.getByRole('textbox', { name: 'Project name' })).toHaveProperty('value', '');
});

test('the Enter that finishes a Japanese word keeps the menu open', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'あめ' } });
  fireEvent.keyDown(shown.field, { key: 'Enter', isComposing: true });

  expect(screen.getByRole('textbox', { name: 'Project name' })).toBe(shown.field);
  expect(shown.program.read().title).toBe('Song');
});

test.each([
  ['a press outside', () => fireEvent.pointerDown(document.body)],
  ['the X', () => fireEvent.click(screen.getByRole('button', { name: 'Close the project menu' }))],
  ['an item', () => fireEvent.click(screen.getByRole('button', { name: /^Examples…/ }))],
])('%s keeps the name just typed', async (_way, leave) => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'Rain song' } });
  leave();

  expect(shown.program.read().title).toBe('Rain song');
  await waitFor(async () => {
    expect(await storedTitle(shown)).toBe('Rain song');
  });
});
