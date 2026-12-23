// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { DragEvent } from 'react';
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

// Opens `.wave` files, and lists their names in place of opening them.
function addWaveOpener(shown: Awaited<ReturnType<typeof showWindow>>): string[] {
  const asked: string[] = [];
  const opener: FileOpener = {
    extensions: ['.wave'],
    open: (file) => {
      asked.push(file.name);
      return Promise.resolve({ kind: 'handled' });
    },
  };
  shown.kernel.apiFor('sea').files.addOpener(opener);
  return asked;
}

function makeWave(name: string): File {
  return new File([new Uint8Array([1])], name);
}

test('only the first of several dropped files opens', async () => {
  const shown = await showWindow();
  await shown.projectStorage.openLastProject();
  const asked = addWaveOpener(shown);

  fireEvent.drop(theWindow(), carrying([makeWave('one.wave'), makeWave('two.wave')]));

  await waitFor(() => {
    expect(asked).toEqual(['one.wave']);
  });
});

test('a file that a tool took is not opened by the window too', async () => {
  const takeDrop = (event: DragEvent) => {
    event.preventDefault();
  };
  const shown = await showWindow({ workspace: <div data-testid="tool" onDrop={takeDrop} /> });
  await shown.projectStorage.openLastProject();
  const asked = addWaveOpener(shown);
  fireEvent.dragOver(screen.getByTestId('tool'), carrying([makeWave('taken.wave')]));

  fireEvent.drop(screen.getByTestId('tool'), carrying([makeWave('taken.wave')]));
  expect(theWindow().hasAttribute('data-file-over')).toBe(false);
  fireEvent.drop(theWindow(), carrying([makeWave('next.wave')]));

  await waitFor(() => {
    expect(asked).toEqual(['next.wave']);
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
