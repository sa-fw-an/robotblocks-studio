// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { listFileOpeners } from '@rbs/kernel';
import type { Kernel } from '@rbs/kernel';
import type { SongsRead } from '../services';
import { quarterNotes, showImportWindow, startImport } from './show-import';

afterEach(cleanup);

const SONG: SongsRead = {
  songs: [{ title: '', song: { changes: [], parts: [quarterNotes('Tune', 2)] } }],
};

// Opens a `.fake` file with this text the way the app's Open a file… does: through the file opener.
function openFromApp(kernel: Kernel, text: string) {
  const fakeOpener = listFileOpeners(kernel.registry).find(({ opener }) =>
    opener.extensions.includes('.fake'),
  );
  if (fakeOpener === undefined) throw new Error('The fake reader added no file opener');
  return fakeOpener.opener.open({ name: 'song.fake', bytes: new TextEncoder().encode(text) });
}

function rowNames(): string[] {
  return screen.getAllByRole('row').map((row) => row.textContent);
}

test('a music file opened from the app opens Import Music with its parts ready to choose', async () => {
  const started = await startImport({ song: SONG });

  const result = await openFromApp(started.kernel, 'song');
  showImportWindow(started);

  expect(result).toEqual({ kind: 'handled' });
  expect(started.record.openedTools).toEqual(['import-song.import']);
  expect(rowNames()).toEqual(['AddPartInstrumentNotesBlocks', 'Tunesound.violin26']);
});

test('a music file opened from the app while Import Music is open shows its parts at once', async () => {
  const started = await startImport({ song: SONG });
  showImportWindow(started);

  await act(() => openFromApp(started.kernel, 'song'));

  expect(rowNames()).toEqual(['AddPartInstrumentNotesBlocks', 'Tunesound.violin26']);
  expect(screen.getByRole('status').textContent).toBe('The file is read. Choose the parts to add.');
});

test("a file the reader can't read gives back the reader's problem, and opens no window", async () => {
  const started = await startImport({ song: SONG });

  const result = await openFromApp(started.kernel, 'not music');

  expect(result).toEqual({ kind: 'problem', key: 'broken' });
  expect(started.record.openedTools).toEqual([]);
});
