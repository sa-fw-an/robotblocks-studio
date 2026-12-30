// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { makeFraction } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import type { SongsRead } from '../services';
import { chooseFile, quarterNotes, showImport } from './show-import';

afterEach(cleanup);

// A violin part named "Tune" with two notes, and a drum part with one hit.
const SONG: SongsRead = {
  songs: [
    {
      title: '',
      song: { changes: [], parts: [quarterNotes('Tune', 2), quarterNotes('', 1, true)] },
    },
  ],
};
const TWO_TUNES: SongsRead = {
  songs: [
    { title: 'Jig', song: { changes: [], parts: [quarterNotes('Fiddle', 1)] } },
    { title: '', song: { changes: [], parts: [quarterNotes('Flute', 3)] } },
  ],
};
const SILENT: SongsRead = { songs: [{ title: '', song: { changes: [], parts: [] } }] };
// Two blocks a note (the note and its pitch), so 1600 notes make more than 3000 blocks.
const BIG: SongsRead = {
  songs: [{ title: '', song: { changes: [], parts: [quarterNotes('Long', 1600)] } }],
};

function rowNames(): string[] {
  return screen.getAllByRole('row').map((row) => row.textContent);
}

test('a chosen file lists its parts, each with its instrument, notes and blocks', async () => {
  await showImport({ song: SONG });

  await chooseFile('song.fake', 'song');

  expect(rowNames()).toEqual([
    'AddPartInstrumentNotesBlocks',
    'Tunesound.violin26',
    'Part 2Drums13',
  ]);
  expect(screen.getByRole('checkbox', { name: 'Tune' })).toHaveProperty('checked', true);
});

test('a file whose notes moved to the grid says so', async () => {
  const [song] = 'songs' in SONG ? SONG.songs : [];
  if (song === undefined) throw new Error('The test has no song');
  await showImport({ moved: { songs: [{ ...song, hasMovedNotes: true }] } });

  await chooseFile('song.fake', 'moved');

  expect(screen.getByRole('status').textContent).toContain('so they moved a little');
});

test('the file picker takes every file ending a reader reads, and the window names them', async () => {
  await showImport({});

  const picker = screen.getByLabelText<HTMLInputElement>('Choose a music file', {
    selector: 'input',
  });
  expect(picker.accept).toBe('.fake');
  expect(screen.getByRole('status').textContent).toContain('(.fake)');
});

test('a file no reader reads says so, and lists no parts', async () => {
  const record = await showImport({ song: SONG });

  await chooseFile('song.txt', 'song');

  expect(screen.getByRole('status').textContent).toBe("Import music can't read that kind of file.");
  // The status line is read out by itself, so the words are not announced a second time.
  expect(record.announced).toEqual([]);
  expect(screen.queryByRole('table')).toBeNull();
});

test("a reader's problem is said in the reader's own words", async () => {
  await showImport({});

  await chooseFile('song.FAKE', 'not music');

  expect(screen.getByRole('status').textContent).toBe('The fake reader says broken.');
});

test('a song with no notes says so, and lists no parts', async () => {
  await showImport({ silent: SILENT });

  await chooseFile('song.fake', 'silent');

  expect(screen.getByRole('status').textContent).toBe('That song has no notes.');
  expect(screen.queryByRole('table')).toBeNull();
});

test('a song with too many different odd note lengths is said kindly, and lists no parts', async () => {
  const isPrime = (number: number) =>
    Array.from({ length: number - 2 }, (_unused, index) => index + 2).every(
      (by) => number % by > 0,
    );
  const primes = Array.from({ length: 996 }, (_unused, index) => index + 2).filter(isPrime);
  const notes = primes.map((bottom) => ({
    start: makeFraction(0, 1),
    length: makeFraction(1, bottom),
    key: 60,
  }));
  const odd: SongsRead = {
    songs: [
      {
        title: '',
        song: { changes: [], parts: [{ name: '', instrument: '', isDrums: false, notes }] },
      },
    ],
  };
  await showImport({ odd });

  await chooseFile('song.fake', 'odd');

  expect(screen.getByRole('status').textContent).toBe('That file could not be read.');
  expect(screen.queryByRole('table')).toBeNull();
});

test('a file of several tunes lets you choose the tune, and lists its parts', async () => {
  await showImport({ tunes: TWO_TUNES });
  await chooseFile('tunes.fake', 'tunes');

  fireEvent.click(screen.getByRole('button', { name: /^Tune/ }));
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Jig',
    'Tune 2',
  ]);
  fireEvent.click(screen.getByRole('option', { name: 'Tune 2' }));

  expect(rowNames()[1]).toBe('Flutesound.violin38');
});

test('a tune with no notes leaves the tune picker, so the other tunes can be reached', async () => {
  const songs = [
    ...('songs' in SILENT ? SILENT.songs : []),
    ...('songs' in SONG ? SONG.songs : []),
  ];
  await showImport({ tunes: { songs } });
  await chooseFile('tunes.fake', 'tunes');

  fireEvent.click(screen.getByRole('button', { name: /^Tune/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Tune 2' }));

  expect(rowNames()[1]).toBe('Tunesound.violin26');
});

test('after Add to project the tune picker goes', async () => {
  await showImport({ tunes: TWO_TUNES });
  await chooseFile('tunes.fake', 'tunes');

  fireEvent.click(screen.getByRole('button', { name: 'Add to project' }));

  expect(screen.queryByRole('button', { name: /^Tune/ })).toBeNull();
});

test('Add to project adds only the chosen parts, in one edit step', async () => {
  const record = await showImport({ song: SONG });
  await chooseFile('song.fake', 'song');

  fireEvent.click(screen.getByRole('checkbox', { name: 'Part 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add to project' }));

  expect(record.applied.map((step) => step.label)).toEqual(['import-song.steps.import']);
  expect(record.added).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.added[0]?.map((stack) => stack[0]?.slots?.name)).toEqual(['Tune']);
  expect(record.unsavedWork).toEqual([true, false]);
});

test('parts of more than 3000 blocks in all show a warning with the count', async () => {
  await showImport({ big: BIG });

  await chooseFile('big.fake', 'big');

  expect(screen.getByText(/make 3202 blocks, more than 3000/)).toBeTruthy();
});

test('with no part chosen, Add to project is off', async () => {
  await showImport({ song: SONG });
  await chooseFile('song.fake', 'song');

  fireEvent.click(screen.getByRole('checkbox', { name: 'Tune' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Part 2' }));

  expect(screen.getByRole('button', { name: 'Add to project' })).toHaveProperty('disabled', true);
});

test('a music file dropped on the drop target lists its parts', async () => {
  await showImport({ song: SONG });
  const file = new File(['song'], 'song.fake');

  fireEvent.drop(screen.getByRole('button', { name: /Drop a music file here/ }), {
    dataTransfer: { files: [file] },
  });

  expect(await screen.findByRole('checkbox', { name: 'Tune' })).toBeTruthy();
});

test('Add to project is the main action and comes first in the bar', async () => {
  await showImport({ song: SONG });

  expect(screen.getAllByRole('button')[0]?.textContent).toBe('Add to project');
});
