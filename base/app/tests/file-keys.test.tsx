// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeEmptyProject, writeSaveFile } from '@rbs/program';
import { addSwim } from './test-base';
import { showWindow } from './window-setup';
import { makeHugeLookingSaveFile } from './zip-sizes';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Downloads go through a link the browser clicks; the test keeps the file names.
function catchDownloads(): string[] {
  const names: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return names;
}

// The browser's file picker, picking this file as soon as it opens.
function pickFileWhenAsked(file: File): void {
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
    this: HTMLInputElement,
  ) {
    Object.defineProperty(this, 'files', { value: [file] });
    this.dispatchEvent(new Event('change'));
  });
}

function makeProjectFile(title: string): File {
  const project = makeEmptyProject({ id: 'p_rain', title, now: '', appVersion: '0.1.0' });
  const bytes = writeSaveFile({ projectText: JSON.stringify(project), assetFiles: new Map() });
  return new File([new Uint8Array(bytes)], `${title}.rbs`);
}

async function showStoredProject(title: string) {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  await shown.projectStorage.renameProject(shown.program.read().id, title);
  return shown;
}

test('Ctrl+S saves the project to a file named after its title, instead of the browser saving the page', async () => {
  await showStoredProject('Song');
  const downloads = catchDownloads();

  const isNotPrevented = fireEvent.keyDown(document.body, { key: 's', ctrlKey: true });

  expect(isNotPrevented).toBe(false);
  await waitFor(() => {
    expect(downloads).toEqual(['Song.rbs']);
  });
});

test('Cmd+O opens a picked file in place of a project with no blocks', async () => {
  const { program } = await showStoredProject('Song');
  pickFileWhenAsked(makeProjectFile('Rain'));

  const isNotPrevented = fireEvent.keyDown(document.body, { key: 'o', metaKey: true });

  expect(isNotPrevented).toBe(false);
  await waitFor(() => {
    expect(program.read().title).toBe('Rain');
  });
});

test('Ctrl+O over a project with blocks asks "Replace or merge?" first, like My Projects', async () => {
  const { program } = await showStoredProject('Song');
  program.apply(addSwim('b1'));
  pickFileWhenAsked(makeProjectFile('Rain'));

  fireEvent.keyDown(document.body, { key: 'o', ctrlKey: true });
  const question = await screen.findByRole('alertdialog', { name: 'Replace or merge?' });
  fireEvent.click(within(question).getByRole('button', { name: 'Replace' }));

  await waitFor(() => {
    expect(program.read().title).toBe('Rain');
  });
});

test('Ctrl+O with a file that is not a project says why in an error notification, and keeps the project open', async () => {
  const { program } = await showStoredProject('Song');
  pickFileWhenAsked(new File([new Uint8Array([0xff, 0xfe])], 'photo.rbs'));

  fireEvent.keyDown(document.body, { key: 'o', ctrlKey: true });

  const words = "Couldn't open the file. This isn't a RobotBlocks project.";
  const notification = (await screen.findByText(words)).closest('.rbs-notification');
  expect(notification?.getAttribute('data-kind')).toBe('error');
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(program.read().title).toBe('Song');
});

test('a save that fails says so in an error notification, and the project stays', async () => {
  const { projectStorage } = await showStoredProject('Song');
  vi.spyOn(projectStorage, 'saveToFile').mockRejectedValue(new Error('The disk is full'));

  fireEvent.keyDown(document.body, { key: 's', ctrlKey: true });

  const words =
    "Couldn't save the file. Your project is still here. Try again, or save it somewhere else.";
  const notification = (await screen.findByText(words)).closest('.rbs-notification');
  expect(notification?.getAttribute('data-kind')).toBe('error');
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('a saved file too big to open again is still written, and a warning says so', async () => {
  const { projectStorage } = await showStoredProject('Song');
  const downloads = catchDownloads();
  const file = { fileName: 'Song.rbs', bytes: makeHugeLookingSaveFile() };
  vi.spyOn(projectStorage, 'saveToFile').mockResolvedValue(file);

  fireEvent.keyDown(document.body, { key: 's', ctrlKey: true });

  const words = 'This project is too big to open (over 20 MB).';
  const notification = (await screen.findByText(words)).closest('.rbs-notification');
  expect(notification?.getAttribute('data-kind')).toBe('warning');
  expect(downloads).toEqual(['Song.rbs']);
});

test('Ctrl+S while typing in a text field is left to the text field', async () => {
  await showStoredProject('Song');
  fireEvent.click(await screen.findByRole('button', { name: 'Song, project menu' }));

  const field = screen.getByRole('textbox', { name: 'Project name' });
  const isNotPrevented = fireEvent.keyDown(field, { key: 's', ctrlKey: true });

  expect(isNotPrevented).toBe(true);
});
