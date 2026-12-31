// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { changingKey, G_MAJOR_KEY, PITCHES } from './pitches-stand-in';
import { showMatrix } from './show-matrix';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('the columns are named by the drums’ words, and the rows by their pitches', async () => {
  await showMatrix();

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  expect(headers).toEqual(['Pitch', 'kick drum', 'snare drum', 'ride bell']);
  expect(screen.getAllByRole('rowheader').map((header) => header.textContent)).toEqual([
    'sol 4',
    'mi 4',
    're 4',
  ]);
});

test('a column for any sound of the kit is named as the drum blocks name it', async () => {
  await showMatrix([
    { id: 'd1', block: { name: 'drums.play-drum', slots: { drum: 'open-hi-hat' } } },
  ]);

  expect(screen.getByRole('columnheader', { name: 'open hi hat' })).not.toBeNull();
});

// A tool block holding one pitch row, as a person may have typed it.
function pitchRow(name: string) {
  return [{ id: 'p1', block: { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } } }];
}

test('in F major a row typed la sharp is named ti flat, as its blocks are written', async () => {
  await showMatrix(pitchRow('la#'));

  expect(screen.getByRole('rowheader').textContent).toBe('ti♭ 4');
  expect(screen.getByRole('button', { name: 'ti♭ 4, kick drum' })).not.toBeNull();
});

test('in G major a row of fa sharp is still named fa sharp', async () => {
  await showMatrix(pitchRow('fa#'), G_MAJOR_KEY);

  expect(screen.getByRole('rowheader').textContent).toBe('fa♯ 4');
});

test('changing the key to F major while the matrix is open names the row la♯ 4 again as ti♭ 4', async () => {
  const { key, changeToFMajor } = changingKey();
  await showMatrix(pitchRow('la#'), key);
  expect(screen.getByRole('rowheader').textContent).toBe('la♯ 4');

  act(changeToFMajor);

  expect(screen.getByRole('rowheader').textContent).toBe('ti♭ 4');
});

test('pressing a cell marks it, plays the pitch, then the drum', async () => {
  vi.useFakeTimers();
  const record = await showMatrix();

  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(
    screen.getByRole('button', { name: 'mi 4, snare drum' }).getAttribute('aria-pressed'),
  ).toBe('true');
  expect(record.played.map((note) => note.hz)).toEqual([PITCHES.hertzOfSemitones(52)]);
  expect(record.hits.map((hit) => hit.instrument)).toEqual(['drums.snare']);
});

test('Make blocks is off until a cell is marked', async () => {
  await showMatrix();

  expect(screen.getByRole('button', { name: 'Make blocks' })).toHaveProperty('disabled', true);
});

test('Make blocks writes every marked row in one edit step', async () => {
  const record = await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, kick drum' }));
  fireEvent.click(screen.getByRole('button', { name: 're 4, ride bell' }));

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.written[0]?.map((block) => block.slots?.drum)).toEqual(['kick', 'ride-bell']);
});

test('the marks are kept: closing the matrix and opening it again from its block brings them back', async () => {
  const record = await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));
  cleanup();

  await showMatrix([], undefined, record.kept.at(-1));

  const cell = screen.getByRole('button', { name: 'mi 4, snare drum' });
  expect(cell.getAttribute('aria-pressed')).toBe('true');
});

test('when a pitch block changes, its row starts empty and the other rows keep their drums', async () => {
  const record = await showMatrix([...pitchRow('sol'), ...pitchRow('mi')]);
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, kick drum' }));
  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));
  cleanup();

  await showMatrix([...pitchRow('sol'), ...pitchRow('fa')], undefined, record.kept.at(-1));

  expect(screen.getByRole('status').textContent).toBe('sol 4 plays kick drum');
});

test('kept marks are not used once the block has other drums', async () => {
  const record = await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));
  cleanup();
  const tomOnly = [{ id: 'd1', block: { name: 'drums.play-drum', slots: { drum: 'tom' } } }];

  await showMatrix(tomOnly, undefined, record.kept.at(-1));

  const pressed = screen
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true');
  expect(pressed).toEqual([]);
});

test('the grid is one Tab stop and the arrow keys move between its cells', async () => {
  await showMatrix();
  const start = screen.getByRole('button', { name: 'sol 4, kick drum' });
  start.focus();

  fireEvent.keyDown(start, { key: 'ArrowDown' });
  fireEvent.keyDown(screen.getByRole('button', { name: 'mi 4, kick drum' }), { key: 'End' });

  const last = screen.getByRole('button', { name: 'mi 4, ride bell' });
  expect(document.activeElement).toBe(last);
  expect(last.tabIndex).toBe(0);
  expect(start.tabIndex).toBe(-1);
});

test('Play is the first and only main action, and turns into Stop while it plays', async () => {
  vi.useFakeTimers();
  await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));

  const main = screen.getByRole('button', { name: 'Play' });
  fireEvent.click(main);
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect([...document.querySelectorAll('.rbs-tool-main')]).toEqual([main]);
  expect(main.textContent).toBe('Stop');
  expect(screen.getByRole('status').textContent).toBe('Playing sol 4');
});

test('Play pressed again before the first sound, then closing the tool, leaves nothing playing', async () => {
  vi.useFakeTimers();
  const record = await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  const playedBefore = record.played.length;
  const main = screen.getByRole('button', { name: 'Play' });

  fireEvent.click(main);
  fireEvent.click(main);
  cleanup();
  act(() => {
    vi.advanceTimersByTime(5000);
  });

  expect(record.played).toHaveLength(playedBefore);
});

test('the status line says which pitch plays which drum, or how to start', async () => {
  await showMatrix();
  expect(screen.getByRole('status').textContent).toBe('Press a square to give a pitch a drum');

  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, kick drum' }));

  expect(screen.getByRole('status').textContent).toBe(
    'sol 4 plays kick drum · mi 4 plays snare drum',
  );
});

test('after Make blocks the status line says what it made and that undo takes them back', async () => {
  await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, kick drum' }));

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the pitch-drum blocks. Undo takes them back.',
  );
});

test('Clear is in the more menu and takes every drum away', async () => {
  await showMatrix();
  fireEvent.click(screen.getByRole('button', { name: 'mi 4, snare drum' }));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));

  const cell = screen.getByRole('button', { name: 'mi 4, snare drum' });
  expect(cell.getAttribute('aria-pressed')).toBe('false');
});
