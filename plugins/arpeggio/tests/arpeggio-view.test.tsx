// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { NewBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock } from '../../tools/services';
import { movableDoSemitones, PITCHES } from './pitches-stand-in';
import { showArpeggio, TEMPO } from './show-arpeggio';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const QUARTER_OF_LA: FoundBlock[] = [
  { id: 'n1', block: { name: 'music.note', slots: { value: '1/4' } } },
  { id: 'p1', block: { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } } },
];
const QUARTER_MILLISECONDS = 60_000 / TEMPO;

function cell(step: number, semitones: number): HTMLElement {
  return screen.getByRole('button', {
    name: `Step ${String(step)}, ${String(semitones)} semitones up`,
  });
}

function isMarked(step: number, semitones: number): boolean {
  return cell(step, semitones).getAttribute('aria-pressed') === 'true';
}

test('the grid has 13 rows of semitones by the tool block’s steps', async () => {
  await showArpeggio([], 6);

  const grid = screen.getByRole('table', { name: 'Arpeggio steps' });
  expect(within(grid).getAllByRole('button')).toHaveLength(13 * 6);
});

test('the steps run left to right in every language', async () => {
  await showArpeggio();

  expect(cell(1, 0).closest('[dir]')?.getAttribute('dir')).toBe('ltr');
});

test('clicking a cell marks it, clears the rest of its step, and plays the note moved up', async () => {
  const record = await showArpeggio(QUARTER_OF_LA);

  fireEvent.click(cell(1, 3));
  fireEvent.click(cell(1, 12));

  expect(isMarked(1, 3)).toBe(false);
  expect(isMarked(1, 12)).toBe(true);
  expect(record.played.at(-1)?.hz).toBe(880);
  expect(record.played.at(-1)?.length).toBe(QUARTER_MILLISECONDS / 1000);
});

test('the arrow keys move between cells and only one cell is a Tab stop', async () => {
  await showArpeggio();
  const start = cell(1, 0);
  start.focus();

  fireEvent.keyDown(start, { key: 'ArrowUp' });
  fireEvent.keyDown(cell(1, 1), { key: 'ArrowRight' });

  expect(document.activeElement).toBe(cell(2, 1));
  expect(cell(2, 1).tabIndex).toBe(0);
  expect(cell(1, 0).tabIndex).toBe(-1);
});

test('Shift with the up arrow, like Move up, moves every mark a row, wrapping the octave to 0', async () => {
  await showArpeggio();
  fireEvent.click(cell(1, 12));
  fireEvent.click(cell(2, 4));

  fireEvent.keyDown(cell(2, 4), { key: 'ArrowUp', shiftKey: true });

  expect(isMarked(1, 0)).toBe(true);
  expect(isMarked(2, 5)).toBe(true);
});

test('Play plays the note once per step at its mark, resting on unmarked steps', async () => {
  vi.useFakeTimers();
  const record = await showArpeggio(QUARTER_OF_LA, 3);
  fireEvent.click(cell(1, 0));
  fireEvent.click(cell(3, 12));
  record.played.length = 0;

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(3 * QUARTER_MILLISECONDS);
  });

  expect(record.played.map((note) => note.hz)).toEqual([440, 880]);
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});

test('Play is the first and only main action, and turns into Stop while it plays', async () => {
  vi.useFakeTimers();
  await showArpeggio(QUARTER_OF_LA, 2);
  fireEvent.click(cell(1, 0));

  const main = screen.getByRole('button', { name: 'Play' });
  fireEvent.click(main);
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect(document.querySelectorAll('.rbs-tool-main')).toHaveLength(1);
  expect(main.textContent).toBe('Stop');
  expect(screen.getByRole('status').textContent).toBe('Playing step 1 of 2');
});

test('Play turns into Stop at once, before the first step sounds, and a press then stops it', async () => {
  vi.useFakeTimers();
  const record = await showArpeggio(QUARTER_OF_LA, 2);
  fireEvent.click(cell(1, 0));
  record.played.length = 0;

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  act(() => {
    vi.advanceTimersByTime(QUARTER_MILLISECONDS);
  });

  expect(record.played).toEqual([]);
  expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
});

test('the status line says how many steps are marked', async () => {
  await showArpeggio([], 4);

  fireEvent.click(cell(2, 7));

  expect(screen.getByRole('status').textContent).toBe('1 of 4 steps marked');
});

test('after Save as action the status line says what it made and that undo takes it back', async () => {
  await showArpeggio(QUARTER_OF_LA, 4);
  fireEvent.click(cell(2, 7));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the arpeggio action. Undo takes it back.',
  );
});

test('Clear is in the more menu and clears every mark', async () => {
  await showArpeggio([], 4);
  fireEvent.click(cell(2, 7));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));

  expect(isMarked(2, 7)).toBe(false);
});

test('Save as action writes each step as a note, a rest or a transposed note', async () => {
  const record = await showArpeggio(QUARTER_OF_LA, 3);
  fireEvent.click(cell(1, 0));
  fireEvent.click(cell(3, 7));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  // In letters spelled for the stand-in's key, F major.
  const la = { name: 'music.pitch', slots: { pitch: { name: 'A', octave: 4 } } };
  const note = (inside: object) => ({
    name: 'music.note',
    slots: { value: '1/4' },
    inside: { do: [inside] },
  });
  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.written).toEqual([
    [
      {
        name: 'logic.action',
        slots: { name: 'arpeggio' },
        inside: {
          do: [
            note(la),
            note({ name: 'music.rest' }),
            { name: 'music.transpose', slots: { semitones: 7 }, inside: { do: [note(la)] } },
          ],
        },
      },
    ],
  ]);
});

// The pitch of the first note in the saved action.
function firstSavedPitch(written: NewBlock[][]): ProjectSlotValue | undefined {
  return written[0]?.[0]?.inside?.do?.[0]?.inside?.do?.[0]?.slots?.pitch;
}

test('in F major a black-key note is saved as B flat, not la sharp', async () => {
  const record = await showArpeggio(
    [
      { id: 'n1', block: { name: 'music.note', slots: { value: '1/4' } } },
      { id: 'p1', block: { name: 'music.pitch', slots: { pitch: { name: 'la#', octave: 4 } } } },
    ],
    2,
  );
  fireEvent.click(cell(1, 0));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  expect(firstSavedPitch(record.written)).toEqual({ name: 'Bb', octave: 4 });
});

test('with movable do on, the saved note plays the pitch the tool played', async () => {
  const record = await showArpeggio(QUARTER_OF_LA, 2);
  fireEvent.click(cell(1, 0));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const semitones = movableDoSemitones(firstSavedPitch(record.written)) ?? 0;
  expect(PITCHES.hertzOfSemitones(semitones)).toBe(record.played[0]?.hz);
});

test('when the block gets another number of steps, the steps still there keep their marks', async () => {
  const record = await showArpeggio([], 4);
  fireEvent.click(cell(2, 7));
  cleanup();

  await showArpeggio([], 5, record.kept.at(-1));

  expect(isMarked(2, 7)).toBe(true);
  expect(screen.getByRole('status').textContent).toBe('1 of 5 steps marked');
});

test('the marks are kept: closing the tool and opening it again from its block brings them back', async () => {
  const record = await showArpeggio();
  fireEvent.click(cell(2, 7));
  cleanup();

  await showArpeggio([], 4, record.kept.at(-1));

  expect(isMarked(2, 7)).toBe(true);
});

test('Home and End move to the first and last step of the row', async () => {
  await showArpeggio([], 4);
  const start = cell(1, 0);
  start.focus();

  fireEvent.keyDown(start, { key: 'End' });
  expect(document.activeElement).toBe(cell(4, 0));
  fireEvent.keyDown(cell(4, 0), { key: 'Home' });
  expect(document.activeElement).toBe(cell(1, 0));
});
