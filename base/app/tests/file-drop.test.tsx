// @vitest-environment happy-dom
import { cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { FileOpener } from '@rbs/plugin-api';
import { makeEmptyProject, writeSaveFile } from '@rbs/program';
import { showWindow } from './window-setup';

afterEach(cleanup);

function makeProjectFile(title: string): File {
  const project = makeEmptyProject({ id: 'p_rain', title, now: '', appVersion: '0.1.0' });
  const bytes = writeSaveFile({ projectText: JSON.stringify(project), assetFiles: new Map() });
  return new File([new Uint8Array(bytes)], `${title}.rbs`);
}

function theWindow(): Element {
  const root = document.querySelector('.rbs-window');
  if (root === null) throw new Error('The window is not drawn');
  return root;
}

// What a drag of these files carries, as the browser hands it over.
function carrying(files: File[]) {
  return { dataTransfer: { types: ['Files'], files, dropEffect: 'none' } };
}

test('a file dropped on the window opens like a file chosen with Open a file…', async () => {
  const { projectStorage, program } = await showWindow();
  await projectStorage.openLastProject();

  fireEvent.drop(theWindow(), carrying([makeProjectFile('Rain')]));

  await waitFor(() => {
    expect(program.read().title).toBe('Rain');
  });
});

test('only the first of several dropped files opens', async () => {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  const asked: string[] = [];
  const opener: FileOpener = {
    extensions: ['.wave'],
    open: (file) => {
      asked.push(file.name);
      return Promise.resolve({ kind: 'handled' });
    },
  };
  shown.kernel.apiFor('sea').files.addOpener(opener);
  const files = ['one.wave', 'two.wave'].map((name) => new File([new Uint8Array([1])], name));

  fireEvent.drop(theWindow(), carrying(files));

  await waitFor(() => {
    expect(asked).toEqual(['one.wave']);
  });
});

test('a file held over the window shows the drop highlight until it leaves', async () => {
  await showWindow();

  const isNotPrevented = fireEvent.dragOver(theWindow(), carrying([makeProjectFile('Rain')]));
  expect(isNotPrevented).toBe(false);
  expect(theWindow().hasAttribute('data-file-over')).toBe(true);

  fireEvent.dragLeave(theWindow(), { relatedTarget: null });
  expect(theWindow().hasAttribute('data-file-over')).toBe(false);
});

test('a drag that carries no files, like dragged text, is left to the browser', async () => {
  const { projectStorage, program } = await showWindow();
  await projectStorage.openLastProject();
  const before = program.read();
  const text = { dataTransfer: { types: ['text/plain'], files: [], dropEffect: 'none' } };

  const isOverNotPrevented = fireEvent.dragOver(theWindow(), text);
  const isDropNotPrevented = fireEvent.drop(theWindow(), text);

  expect(isOverNotPrevented).toBe(true);
  expect(isDropNotPrevented).toBe(true);
  expect(theWindow().hasAttribute('data-file-over')).toBe(false);
  expect(program.read()).toBe(before);
});
