// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ImportedSong } from '../../import-song/services';
import { TuneView } from '../tools/tune-view';
import { sentBody, serverAnswers } from './fake-server';
import { showTool } from './show-tool';
import { MELODY } from './test-project';

const TUNE = 'X:1\nT:Happy\nK:C\nC D E F |';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function makeTune(wish: string) {
  fireEvent.change(screen.getByLabelText('What tune shall I make?'), { target: { value: wish } });
  await act(async () => {
    screen.getByRole('button', { name: 'Make a tune' }).click();
    await Promise.resolve();
  });
}

test('a wish makes a tune shown in ABC notation, and Add to project adds it as one song', async () => {
  const fetchFake = serverAnswers({ abc: TUNE });
  const addedSongs: ImportedSong[] = [];
  await showTool(TuneView, MELODY, undefined, addedSongs);

  await makeTune('a happy tune in C');
  const shown = await screen.findByLabelText('The tune in ABC notation');
  act(() => {
    screen.getByRole('button', { name: 'Add to project' }).click();
  });

  expect(sentBody(fetchFake)).toEqual({ wish: 'a happy tune in C' });
  expect(shown.textContent).toBe(TUNE);
  expect(addedSongs).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe(
    'The tune is added as Start stacks. One undo takes it back.',
  );
});

test("a tune the ABC reader can't read is said in the reader's words, and nothing is added", async () => {
  serverAnswers({ abc: 'X:1\nnot a tune' });
  const addedSongs: ImportedSong[] = [];
  await showTool(TuneView, MELODY, undefined, addedSongs);

  await makeTune('a tune');
  await screen.findByLabelText('The tune in ABC notation');
  act(() => {
    screen.getByRole('button', { name: 'Add to project' }).click();
  });

  expect(addedSongs).toEqual([]);
  expect(screen.getByRole('status').textContent).toBe('the ABC reader says noTune');
});

test('Make a tune is off until a wish is typed', async () => {
  await showTool(TuneView, MELODY);

  expect(screen.getByRole('button', { name: 'Make a tune' })).toHaveProperty('disabled', true);
});
