// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { G_MAJOR_KEY } from './pitches-stand-in';
import { JUST_C4_HZ, showTemperament } from './show-temperament';
import { JUST_FROM_G3, pick } from './temperament-picks';

afterEach(cleanup);

// The words of each option in a dropdown's list, read with the list open, then closed again.
function optionWords(label: string): string[] {
  const button = screen.getByRole('button', { name: new RegExp(`^${label}`) });
  fireEvent.click(button);
  const words = screen.getAllByRole('option').map((option) => option.textContent);
  fireEvent.click(button);
  return words;
}

test('a set-temperament block inside the tool block picks the temperament and base pitch', async () => {
  await showTemperament(JUST_FROM_G3);

  expect(screen.getByRole('button', { name: 'Temperament just intonation' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Base pitch sol 3' })).toBeDefined();
  expect(screen.getAllByRole('row')).toHaveLength(13);
});

test('choosing another temperament shows its steps', async () => {
  await showTemperament();

  pick('Temperament', 'equal (5 steps)');

  expect(screen.getAllByRole('button', { name: /^Play step/ })).toHaveLength(5);
});

test('pressing a step plays it at its hertz from the base pitch', async () => {
  const record = await showTemperament();

  fireEvent.click(screen.getByRole('button', { name: 'Play step 9' }));

  expect(record.played.at(-1)?.hz).toBeCloseTo(440);
});

test('in just intonation a step plays at the hertz music gives the base pitch: C4 is 264', async () => {
  const record = await showTemperament();
  pick('Temperament', 'just intonation');

  fireEvent.click(screen.getByRole('button', { name: 'Play step 7' }));

  expect(record.played.at(-1)?.hz).toBeCloseTo((JUST_C4_HZ * 3) / 2);
});

test('Stop still stops Play all while it plays the octave', async () => {
  vi.useFakeTimers();
  const record = await showTemperament();
  fireEvent.click(screen.getByRole('button', { name: 'Play all' }));
  // Equal temperament's 12 steps, 0.3 s each, reach the octave.
  act(() => {
    vi.advanceTimersByTime(12 * 300);
  });

  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
  const playedAtStop = record.played.length;
  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(record.played).toHaveLength(playedAtStop);
  vi.useRealTimers();
});

test('after Make blocks the status line says what it made and that undo takes it back', async () => {
  await showTemperament(JUST_FROM_G3);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the set temperament block. Undo takes it back.',
  );
});

test('Make blocks writes one set-temperament in one edit step', async () => {
  const record = await showTemperament(JUST_FROM_G3);

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.written).toEqual([
    [
      {
        name: 'music.set-temperament',
        slots: { temperament: 'just', base: { name: 'G', octave: 3 } },
      },
    ],
  ]);
});

// The words in the last column of each step's row: its nearest equal semitone and how far off it is.
function nearestWords(): string[] {
  const cells = screen.getAllByRole('row').map((row) => row.querySelector('td:last-child'));
  return cells.flatMap((cell) => (cell === null ? [] : [cell.textContent]));
}

test('in F major the base pitch list names the black key below B ti flat, and Make blocks writes B flat', async () => {
  const record = await showTemperament();

  pick('Base pitch', 'ti♭ 4');
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(optionWords('Base pitch')[10]).toBe('ti♭ 4');
  expect(record.written[0]?.[0]?.slots?.base).toEqual({ name: 'Bb', octave: 4 });
});

test('a step on its semitone is 0.0 cents off, never -0.0', async () => {
  await showTemperament();

  const offs = nearestWords().map((words) => words.split(' ').at(-1));
  expect(new Set(offs)).toEqual(new Set(['+0.0']));
});

test('in F major the table names the nearest equal semitone of step 10 from C ti flat', async () => {
  await showTemperament();

  expect(nearestWords()[10]).toMatch(/^ti♭ 4 /);
});

test('in G major the base pitch list and the table still name the black key above F fa sharp', async () => {
  await showTemperament([], undefined, undefined, G_MAJOR_KEY);

  expect(optionWords('Base pitch')[6]).toBe('fa♯ 4');
  expect(nearestWords()[6]).toMatch(/^fa♯ 4 /);
});

test('the 1/3 comma meantone shows the 19 steps music gives for it', async () => {
  await showTemperament();

  pick('Temperament', 'meantone (1/3 comma, 19 steps)');

  expect(screen.getAllByRole('button', { name: /^Play step/ })).toHaveLength(19);
});

test('both the 1/3 and 1/4 comma meantones are in the temperament list, with custom', async () => {
  await showTemperament();
  const words = optionWords('Temperament');

  expect(words).toEqual(
    expect.arrayContaining([
      'meantone (1/3 comma, 19 steps)',
      'meantone (1/4 comma, 21 steps)',
      'custom',
    ]),
  );
});

test('Play all is the first and only main action', async () => {
  await showTemperament();

  const main = document.querySelectorAll('.rbs-tool-main');

  expect(main).toHaveLength(1);
  expect(main[0]?.textContent).toBe('Play all');
  expect(document.querySelector('.rbs-tool-actions button')).toBe(main[0]);
});

test('the status line names the temperament, its steps and the base pitch with its hertz', async () => {
  await showTemperament();

  expect(screen.getByRole('status').textContent).toMatch(
    /^equal \(12 steps\): 12 steps from .+, \d+\.\d\d Hz$/,
  );
});
