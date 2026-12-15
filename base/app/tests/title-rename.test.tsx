// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

// Opens a stored project called "Song" and presses its title.
async function startRenaming() {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  await shown.projectStorage.renameProject(shown.program.read().id, 'Song');
  fireEvent.click(await screen.findByRole('button', { name: 'Rename Song' }));
  const field = screen.getByRole('textbox', { name: 'Project name' });
  return { ...shown, field };
}

async function storedTitle(shown: Awaited<ReturnType<typeof startRenaming>>): Promise<string> {
  const [stored] = await shown.projectStorage.listProjects();
  return stored?.title ?? '';
}

test('pressing the title turns it into a name box with the title in it, focused', async () => {
  const { field } = await startRenaming();

  expect(field).toHaveProperty('value', 'Song');
  expect(document.activeElement).toBe(field);
});

test('Enter saves the new name, trimmed, in the project and in My Projects', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: '  Rain song  ' } });
  fireEvent.keyDown(shown.field, { key: 'Enter' });

  expect(await screen.findByRole('button', { name: 'Rename Rain song' })).toBe(
    document.activeElement,
  );
  expect(shown.program.read().title).toBe('Rain song');
  expect(await storedTitle(shown)).toBe('Rain song');
});

test('Enter is used up by the name box, so it does not press the title again and reopen the box', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'Rain song' } });
  const isNotUsedUp = fireEvent.keyDown(shown.field, { key: 'Enter' });

  expect(isNotUsedUp).toBe(false);
});

test('leaving the name box saves the name too', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'Rain song' } });
  fireEvent.blur(shown.field);

  await waitFor(() => {
    expect(shown.program.read().title).toBe('Rain song');
  });
});

test('Escape keeps the old name and gives the focus back to the title', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'Rain song' } });
  fireEvent.keyDown(shown.field, { key: 'Escape' });

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Rename Song' }));
  expect(shown.program.read().title).toBe('Song');
});

test('a name of only spaces keeps the old name', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: '   ' } });
  fireEvent.keyDown(shown.field, { key: 'Enter' });

  expect(screen.getByRole('button', { name: 'Rename Song' })).toBeTruthy();
  expect(shown.program.read().title).toBe('Song');
});

test('an untitled project is named "Untitled project" on its rename button, and its box starts empty', async () => {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();

  fireEvent.click(screen.getByRole('button', { name: 'Rename Untitled project' }));

  expect(screen.getByRole('textbox', { name: 'Project name' })).toHaveProperty('value', '');
});

test('the Enter that finishes a Japanese word keeps the name box open', async () => {
  const shown = await startRenaming();

  fireEvent.change(shown.field, { target: { value: 'あめ' } });
  fireEvent.keyDown(shown.field, { key: 'Enter', isComposing: true });

  expect(screen.getByRole('textbox', { name: 'Project name' })).toBe(shown.field);
  expect(shown.program.read().title).toBe('Song');
});
