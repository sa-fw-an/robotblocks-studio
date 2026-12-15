// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeEmptyProject, writeSaveFile } from '@rbs/program';
import { addSwim } from './test-base';
import { showWindow } from './window-setup';

afterEach(cleanup);

function makeSaveFile(title: string): Uint8Array {
  const project = makeEmptyProject({ id: 'p_rain', title, now: '', appVersion: '0.1.0' });
  return writeSaveFile({ projectText: JSON.stringify(project), assetFiles: new Map() });
}

async function showOpenWindow() {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  return { ...shown, files: shown.kernel.apiFor('sea').files };
}

test("a plugin's openProject opens save file bytes in place of a project with no blocks", async () => {
  const { program, files } = await showOpenWindow();

  const isOpened = await files.openProject({ bytes: makeSaveFile('Rain'), title: 'Rain' });

  expect(program.read().title).toBe('Rain');
  expect(isOpened).toBe(true);
});

test('a plugin\'s openProject over a project with blocks asks "Replace or merge?" first', async () => {
  const { program, files } = await showOpenWindow();
  program.apply(addSwim('b1'));

  const opened = files.openProject({ bytes: makeSaveFile('Rain'), title: 'Rain' });
  const question = await screen.findByRole('alertdialog', { name: 'Replace or merge?' });
  fireEvent.click(within(question).getByRole('button', { name: 'Replace' }));

  expect(await opened).toBe(true);
  expect(program.read().title).toBe('Rain');
});

test('a plugin\'s openProject gives back false after Cancel at "Replace or merge?"', async () => {
  const { program, files } = await showOpenWindow();
  program.apply(addSwim('b1'));
  const titleBefore = program.read().title;

  const opened = files.openProject({ bytes: makeSaveFile('Rain'), title: 'Rain' });
  const question = await screen.findByRole('alertdialog', { name: 'Replace or merge?' });
  fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));

  expect(await opened).toBe(false);
  expect(program.read().title).toBe(titleBefore);
});

test("a plugin's openProject with bytes that are not a project says why, and keeps the project open", async () => {
  const { program, files } = await showOpenWindow();
  const titleBefore = program.read().title;

  const isOpened = await files.openProject({ bytes: new Uint8Array([0xff, 0xfe]), title: 'photo' });

  const words = "Couldn't open the file. This isn't a RobotBlocks project.";
  await waitFor(() => {
    expect(screen.getByText(words).closest('.rbs-notification')).not.toBeNull();
  });
  expect(program.read().title).toBe(titleBefore);
  expect(isOpened).toBe(false);
});
