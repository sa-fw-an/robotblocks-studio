// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { AddFileInput, addFile } from '../add-file';
import contents from '../main';
import { startMedia } from './start-media';

afterEach(cleanup);

function pngFile(): File {
  return new File([new Uint8Array([1, 2, 3])], 'drum.png', { type: 'image/png' });
}

test('adding a file keeps it and adds it to the project in one undoable step', async () => {
  const world = await startMedia();

  await addFile(world.api, pngFile());

  expect(world.happened.steps).toMatchObject([
    { label: 'media.add-file.step', source: 'user', changes: [{ kind: 'addAsset' }] },
  ]);
  expect(world.project.assets.map((asset) => asset.name)).toEqual(['drum.png']);
  expect(world.happened.announced).toEqual(['media.add-file.added']);
});

test('adding a file the project already has makes no step', async () => {
  const world = await startMedia();
  await addFile(world.api, pngFile());

  await addFile(world.api, pngFile());

  expect(world.happened.steps).toHaveLength(1);
});

test('a file the store refuses adds nothing and says why', async () => {
  const world = await startMedia();
  world.api.assets.store = () => Promise.reject(new Error('too big'));

  await addFile(world.api, pngFile());

  expect(world.happened.steps).toEqual([]);
  expect(world.happened.announced).toEqual(['media.add-file.refused']);
});

function addFilePiece() {
  const piece = contents.pieces?.find((placed) => placed.name === 'add-file');
  if (piece === undefined) throw new Error('The media plugin has no add-file piece');
  return piece;
}

test('a file picked in the view’s input is added to the project', async () => {
  const world = await startMedia();
  render(<AddFileInput api={world.api} />);
  const input = screen.getByLabelText<HTMLInputElement>('media.add-file.label', {
    selector: 'input',
  });

  expect(input.accept).toBe('image/*,audio/*,.json,.txt');
  fireEvent.change(input, { target: { files: [pngFile()] } });

  await waitFor(() => {
    expect(world.happened.steps).toHaveLength(1);
  });
});

test('the piece gives its label, the add-picture icon and an act, so the base draws its toolbar button', () => {
  const piece = addFilePiece();

  expect(piece.label).toBe('media.add-file.label');
  expect(piece.icon).toBe('addImage');
  expect(piece.act).toBeDefined();
});

test('the view draws no toolbar button of its own', async () => {
  const world = await startMedia();
  render(<AddFileInput api={world.api} />);

  expect(screen.queryByRole('button')).toBeNull();
});

test('the piece’s act opens the view’s file picker, from the toolbar button or from More', async () => {
  const world = await startMedia();
  render(<AddFileInput api={world.api} />);
  const input = screen.getByLabelText<HTMLInputElement>('media.add-file.label', {
    selector: 'input',
  });
  const opened: string[] = [];
  input.addEventListener('click', () => opened.push('picker'));

  addFilePiece().act?.(world.api);

  expect(opened).toEqual(['picker']);
});
