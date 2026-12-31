// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import { changingKey, LETTERS_KEY, showScanner } from './show-scanner';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// At 120 quarter notes a minute, one column (a 1/8 note) lasts 250 ms.
const COLUMN_MILLISECONDS = 250;

function cell(name: string): HTMLElement {
  return screen.getByRole('button', { name: new RegExp(`^${name}, `) });
}

function cellNames(): string[] {
  const grid = screen.getByRole('group', { name: 'Notes' });
  return [...grid.querySelectorAll('[aria-label]')].map(
    (each) => each.getAttribute('aria-label') ?? '',
  );
}

test("the rows are the key's eight notes, highest at the top, with 16 columns to start", async () => {
  await showScanner();

  const names = cellNames();
  expect(names).toHaveLength(8 * 16);
  expect(names[0]).toBe('do 5, column 1, off');
  expect(names[16]).toBe('ti 4, column 1, off');
  expect(names.at(-1)).toBe('do 4, column 16, off');
});

test('the pitch blocks inside the tool block are the rows, highest at the top, each pitch once', async () => {
  const pitchBlock = (name: string, octave: number) => ({
    id: `${name}${String(octave)}`,
    block: { name: 'music.pitch', slots: { pitch: { name, octave } } },
  });
  const setup = [
    pitchBlock('mi', 4),
    pitchBlock('sol', 5),
    pitchBlock('do', 4),
    pitchBlock('mi', 4),
  ];

  await showScanner(undefined, undefined, setup);

  const names = cellNames();
  expect(names).toHaveLength(3 * 16);
  expect([names[0], names[16], names[32]]).toEqual([
    'sol 5, column 1, off',
    'mi 4, column 1, off',
    'do 4, column 1, off',
  ]);
});

// The blocks in the mouth of the palette's scanner, as the tools service lists them.
function paletteSetup() {
  const blocks = contents.templates?.[0]?.block.inside?.do ?? [];
  return blocks.map(({ name, slots }, index) => ({
    id: `b${String(index)}`,
    block: { name, slots },
  }));
}

test('with drums off, a drum block in the tool block gives no row, and the pitches still do', async () => {
  await showScanner(undefined, undefined, paletteSetup(), false);

  const firstCells = cellNames().filter((name) => name.includes('column 1,'));
  expect(firstCells).toEqual(
    ['sol 4', 'fa 4', 'mi 4', 're 4', 'do 4'].map((row) => `${row}, column 1, off`),
  );
});

test('the palette scanner has the rows sol down to do, then a kick drum that Play hits', async () => {
  const record = await showScanner(undefined, undefined, paletteSetup());

  const names = [0, 1, 2, 3, 4, 5].map((row) => cellNames()[row * 16]);
  expect(names).toEqual(
    ['sol 4', 'fa 4', 'mi 4', 're 4', 'do 4', 'kick drum'].map((row) => `${row}, column 1, off`),
  );
  fireEvent.click(cell('kick drum, column 1'));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(record.hits).toEqual([expect.objectContaining({ instrument: 'drums.kick' })]);
});

test('the rows are named in the pitch names music gives, like letters when a person picked them', async () => {
  await showScanner(undefined, LETTERS_KEY);

  const names = cellNames();
  expect(names[0]).toBe('C 5, column 1, off');
  expect(names.at(-1)).toBe('C 4, column 16, off');
});

test('the rows are named again as soon as music spells pitches another way, with no other action', async () => {
  const { key, changeToLetters } = changingKey();
  await showScanner(undefined, key);

  act(changeToLetters);

  expect(cellNames()[0]).toBe('C 5, column 1, off');
  expect(screen.getByText('B 4')).not.toBeNull();
});

test('clicking a cell switches it on, says so, and marks unsaved work; clicking again switches it off', async () => {
  const record = await showScanner();

  fireEvent.click(cell('sol 4, column 3'));
  expect(cell('sol 4, column 3').getAttribute('aria-pressed')).toBe('true');
  expect(cell('sol 4, column 3').getAttribute('aria-label')).toBe('sol 4, column 3, on');
  fireEvent.click(cell('sol 4, column 3'));

  expect(cell('sol 4, column 3').getAttribute('aria-pressed')).toBe('false');
  expect(record.announced).toEqual(['Note on', 'Note off']);
  expect(record.unsavedWork).toEqual([true, true]);
});

test('arrow keys move the focus from cell to cell, and Space switches the focused cell', async () => {
  await showScanner();

  cell('do 5, column 1').focus();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowRight' });
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowDown' });
  fireEvent.keyDown(document.activeElement ?? document.body, { key: ' ' });

  expect(document.activeElement).toBe(cell('ti 4, column 2'));
  expect(cell('ti 4, column 2').getAttribute('aria-pressed')).toBe('true');
});

test('arrow keys stop at the edge of the grid', async () => {
  await showScanner();

  cell('do 5, column 1').focus();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowUp' });
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowLeft' });

  expect(document.activeElement).toBe(cell('do 5, column 1'));
});

test('End and Home move the focus to the ends of a row', async () => {
  await showScanner();

  cell('re 4, column 3').focus();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'End' });
  expect(document.activeElement).toBe(cell('re 4, column 16'));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Home' });
  expect(document.activeElement).toBe(cell('re 4, column 1'));
});

test('Save as action writes the notes as one edit step: a bricks action of note blocks in a tie', async () => {
  const record = await showScanner();
  fireEvent.click(cell('mi 4, column 1'));
  fireEvent.click(cell('mi 4, column 2'));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.applied[0]?.label).toBe('lego-scanner.steps.save');
  expect(record.written[0]?.word).toBe('bricks');
  expect(record.written[0]?.blocks).toEqual([
    {
      name: 'music.tie',
      inside: {
        do: [
          {
            name: 'music.note',
            slots: { value: '1/4' },
            inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } }] },
          },
          { name: 'music.note', slots: { value: '7/4' }, inside: { do: [{ name: 'music.rest' }] } },
        ],
      },
    },
  ]);
  expect(record.unsavedWork.at(-1)).toBe(false);
});

test('after Save as action the status line says the action is made and undo takes it back', async () => {
  await showScanner();
  fireEvent.click(cell('mi 4, column 1'));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the LEGO scanner action. Undo takes it back.',
  );
});

test('Play and Save as action wait until the grid has a note', async () => {
  await showScanner();

  expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', true);
  expect(screen.getByRole('button', { name: 'Save as action' })).toHaveProperty('disabled', true);
});

test('fewer columns keep the cells that still fit', async () => {
  await showScanner();
  fireEvent.click(cell('re 4, column 2'));
  fireEvent.click(cell('re 4, column 12'));

  fireEvent.click(screen.getByRole('button', { name: '8' }));

  expect(cellNames()).toHaveLength(8 * 8);
  expect(cell('re 4, column 2').getAttribute('aria-pressed')).toBe('true');
});

test('Play sounds each note when the sweep reaches it, for all its columns, then stops by itself', async () => {
  vi.useFakeTimers();
  const record = await showScanner();
  fireEvent.click(cell('do 4, column 1'));
  fireEvent.click(cell('do 4, column 2'));
  fireEvent.click(cell('sol 4, column 4'));

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  expect(record.played.map((note) => [note.hz, note.length])).toEqual([[48, 0.5]]);
  act(() => {
    vi.advanceTimersByTime(3 * COLUMN_MILLISECONDS);
  });
  expect(record.played.map((note) => [note.hz, note.length])).toEqual([
    [48, 0.5],
    [55, 0.25],
  ]);
  act(() => {
    vi.advanceTimersByTime(16 * COLUMN_MILLISECONDS);
  });

  expect(screen.getByRole('button', { name: 'Play' })).toBeDefined();
});

test('Stop stops the sweep, so no more notes sound', async () => {
  vi.useFakeTimers();
  const record = await showScanner();
  fireEvent.click(cell('do 4, column 1'));
  fireEvent.click(cell('do 4, column 5'));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  act(() => {
    vi.advanceTimersByTime(16 * COLUMN_MILLISECONDS);
  });

  expect(record.played).toHaveLength(1);
});

test('without the camera plugin only Choose a picture shows', async () => {
  await showScanner();

  expect(screen.getByRole('button', { name: 'Choose a picture' })).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Live camera' })).toBeNull();
});

test('Play is the first action in the bar', async () => {
  await showScanner();

  expect(screen.getAllByRole('button')[0]?.textContent).toBe('Play');
});

test('the chosen number of columns is the pressed chip', async () => {
  await showScanner();

  expect(screen.getByRole('button', { name: '16' }).getAttribute('aria-pressed')).toBe('true');
});

test('Clear in the ⋯ menu switches every cell off', async () => {
  await showScanner();
  fireEvent.click(cell('re 4, column 2'));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));

  expect(cell('re 4, column 2').getAttribute('aria-pressed')).toBe('false');
});

test('the eye dropper waits until there is a picture', async () => {
  await showScanner();

  expect(screen.getByRole('button', { name: 'Pick the background' })).toHaveProperty(
    'disabled',
    true,
  );
});
