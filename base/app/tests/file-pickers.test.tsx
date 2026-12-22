// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeEmptyProject, writeSaveFile } from '@rbs/program';
import { startStorage } from './storage-base';
import { showWindow } from './window-setup';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// A file on the device, as Chrome's pickers hand it over. Tests set what the user allows and whether it moved.
class FakeFileHandle {
  written: Uint8Array[] = [];
  permission: PermissionState = 'granted';
  isGone = false;
  failsToWrite = false;
  constructor(
    readonly name: string,
    private readonly contents: Uint8Array = new Uint8Array(),
  ) {}
  getFile(): Promise<File> {
    if (this.isGone) return Promise.reject(new DOMException('Moved away', 'NotFoundError'));
    return Promise.resolve(new File([new Uint8Array(this.contents)], this.name));
  }
  queryPermission(): Promise<PermissionState> {
    return Promise.resolve(this.permission === 'granted' ? 'granted' : 'prompt');
  }
  requestPermission(): Promise<PermissionState> {
    return Promise.resolve(this.permission);
  }
  createWritable() {
    if (this.failsToWrite) return Promise.reject(new Error('The disk is full'));
    return Promise.resolve({
      write: (bytes: Uint8Array) => {
        this.written.push(bytes);
        return Promise.resolve();
      },
      close: () => Promise.resolve(),
    });
  }
}

function makeProjectFile(title: string): FakeFileHandle {
  const project = makeEmptyProject({ id: 'p_rain', title, now: '', appVersion: '0.1.0' });
  const bytes = writeSaveFile({ projectText: JSON.stringify(project), assetFiles: new Map() });
  return new FakeFileHandle(`${title}.rbs`, bytes);
}

// The browser's open and save pickers: open picks `opened`, save picks `saved`, or the user closes it.
function stubPickers(opened: FakeFileHandle, saved: FakeFileHandle | 'closed') {
  vi.stubGlobal('FileSystemFileHandle', FakeFileHandle);
  const showOpenFilePicker = vi.fn(() => Promise.resolve([opened]));
  const showSaveFilePicker = vi.fn(() =>
    saved === 'closed'
      ? Promise.reject(new DOMException('The user closed it', 'AbortError'))
      : Promise.resolve(saved),
  );
  vi.stubGlobal('showOpenFilePicker', showOpenFilePicker);
  vi.stubGlobal('showSaveFilePicker', showSaveFilePicker);
  return { showOpenFilePicker, showSaveFilePicker };
}

async function showStoredProject(title: string) {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  await shown.projectStorage.renameProject(shown.program.read().id, title);
  return shown;
}

function pressKey(key: string): void {
  fireEvent.keyDown(document.body, { key, ctrlKey: true });
}

// Opens `file` with Ctrl+O, so the project keeps it for the next save.
async function openWithPicker(file: FakeFileHandle, saved: FakeFileHandle | 'closed') {
  const shown = await showStoredProject('Song');
  const pickers = stubPickers(file, saved);
  pressKey('o');
  await waitFor(() => {
    expect(shown.program.read().title).toBe(file.name.replace('.rbs', ''));
  });
  return { ...shown, pickers };
}

function openProjectMenu(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: /, project menu$/ }));
  return screen.getByRole('dialog', { name: 'Project' });
}

function chooseInProjectMenu(item: string): void {
  fireEvent.click(within(openProjectMenu()).getByText(item));
}

test('Ctrl+O opens with the picker, then Ctrl+S writes back to that same file without asking', async () => {
  const rain = makeProjectFile('Rain');
  const { pickers } = await openWithPicker(rain, new FakeFileHandle('Other.rbs'));

  pressKey('s');

  await waitFor(() => {
    expect(rain.written).toHaveLength(1);
  });
  expect(pickers.showSaveFilePicker).not.toHaveBeenCalled();
});

test('the first save of a project with no file asks where to save it, named after the project', async () => {
  await showStoredProject('Song');
  const chosen = new FakeFileHandle('Song.rbs');
  const pickers = stubPickers(makeProjectFile('Rain'), chosen);

  pressKey('s');

  await waitFor(() => {
    expect(chosen.written).toHaveLength(1);
  });
  expect(pickers.showSaveFilePicker).toHaveBeenCalledWith(
    expect.objectContaining({ suggestedName: 'Song.rbs' }),
  );
});

test('Download a copy in the project menu asks for a new file even when the project has one, and Download a file then uses the new one', async () => {
  const old = makeProjectFile('Rain');
  const chosen = new FakeFileHandle('New.rbs');
  await openWithPicker(old, chosen);

  chooseInProjectMenu('Download a copy');
  await waitFor(() => {
    expect(chosen.written).toHaveLength(1);
  });
  chooseInProjectMenu('Download a file');

  await waitFor(() => {
    expect(chosen.written).toHaveLength(2);
  });
  expect(old.written).toEqual([]);
});

test('closing the save picker is a quiet cancel: nothing is written and no problem shows', async () => {
  const { projectStorage, program } = await showStoredProject('Song');
  const pickers = stubPickers(makeProjectFile('Rain'), 'closed');

  pressKey('s');

  await waitFor(() => {
    expect(pickers.showSaveFilePicker).toHaveBeenCalled();
  });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(await projectStorage.fileHandleOf(program.read().id)).toBeUndefined();
});

test('when the user refuses to let the app write to the kept file, Save asks for a new file', async () => {
  const refused = makeProjectFile('Rain');
  const chosen = new FakeFileHandle('Rain copy.rbs');
  await openWithPicker(refused, chosen);
  refused.permission = 'denied';

  pressKey('s');

  await waitFor(() => {
    expect(chosen.written).toHaveLength(1);
  });
  expect(refused.written).toEqual([]);
});

test('a kept file that was moved away is saved as a new file', async () => {
  const moved = makeProjectFile('Rain');
  const chosen = new FakeFileHandle('Rain.rbs');
  await openWithPicker(moved, chosen);
  moved.isGone = true;

  pressKey('s');

  await waitFor(() => {
    expect(chosen.written).toHaveLength(1);
  });
});

test('a write that fails says so in an error notification', async () => {
  await showStoredProject('Song');
  const full = new FakeFileHandle('Song.rbs');
  full.failsToWrite = true;
  stubPickers(makeProjectFile('Rain'), full);

  pressKey('s');

  const words =
    "Couldn't save the file. Your project is still here. Try again, or save it somewhere else.";
  const notification = (await screen.findByText(words)).closest('.rbs-notification');
  expect(notification?.getAttribute('data-kind')).toBe('error');
});

test('My Projects opens a file with the picker and keeps it for Save', async () => {
  const { projectStorage, program } = await showStoredProject('Song');
  const rain = makeProjectFile('Rain');
  stubPickers(rain, 'closed');

  chooseInProjectMenu('Open…');
  const dialog = screen.getByRole('dialog', { name: 'My Projects' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Open a file…' }));

  await waitFor(() => {
    expect(program.read().title).toBe('Rain');
  });
  expect(await projectStorage.fileHandleOf(program.read().id)).toBe(rain);
});

test('Download a copy shows in the project menu only where the browser has file pickers', async () => {
  await showStoredProject('Song');
  expect(within(openProjectMenu()).queryByText('Download a copy')).toBeNull();
  cleanup();

  stubPickers(makeProjectFile('Rain'), 'closed');
  await showStoredProject('Song');
  expect(within(openProjectMenu()).getByText('Download a copy')).toBeTruthy();
});

test('deleting a project forgets its file', async () => {
  vi.stubGlobal('FileSystemFileHandle', FakeFileHandle);
  const { storage, program, database } = await startStorage();
  await storage.openLastProject();
  const id = program.read().id;
  await database.write([{ store: 'fileHandles', key: id, value: new FakeFileHandle('Song.rbs') }]);
  expect(await storage.fileHandleOf(id)).toBeDefined();

  await storage.deleteProject(id);

  expect(await storage.fileHandleOf(id)).toBeUndefined();
});
