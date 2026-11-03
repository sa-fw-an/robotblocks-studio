// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { AddFileButton, addFile } from '../add-file-button';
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

test('the toolbar button opens the file picker, and a picked file is added', async () => {
  const world = await startMedia();
  render(<AddFileButton api={world.api} />);
  const input = screen.getByLabelText<HTMLInputElement>('media.add-file.label', {
    selector: 'input',
  });

  expect(screen.getByRole('button', { name: 'media.add-file.label' })).toBeDefined();
  expect(input.accept).toBe('image/*,audio/*,.json,.txt');
  fireEvent.change(input, { target: { files: [pngFile()] } });

  await waitFor(() => {
    expect(world.happened.steps).toHaveLength(1);
  });
});

test('the toolbar button is an icon with a tip, so its long words never crowd the toolbar', async () => {
  const world = await startMedia();
  render(<AddFileButton api={world.api} />);
  const button = screen.getByRole('button', { name: 'media.add-file.label' });

  expect(button.className).toBe('rbs-icon-button');
  expect(button.dataset.tip).toBe('media.add-file.label');
  expect(button.textContent).toBe('');
});

test("the toolbar button draws the window's own add-picture icon", async () => {
  const world = await startMedia();
  render(<AddFileButton api={world.api} />);
  const button = screen.getByRole('button', { name: 'media.add-file.label' });

  expect(button.querySelector('svg')?.classList.contains('rbs-icon-addImage')).toBe(true);
});

test('the piece’s act opens the same file picker as its button, so it works from More', async () => {
  const world = await startMedia();
  render(<AddFileButton api={world.api} />);
  const input = screen.getByLabelText<HTMLInputElement>('media.add-file.label', {
    selector: 'input',
  });
  const opened: string[] = [];
  input.addEventListener('click', () => opened.push('picker'));
  const piece = contents.pieces?.find((placed) => placed.name === 'add-file');

  piece?.act?.(world.api);
  fireEvent.click(screen.getByRole('button', { name: 'media.add-file.label' }));

  expect(opened).toEqual(['picker', 'picker']);
});
