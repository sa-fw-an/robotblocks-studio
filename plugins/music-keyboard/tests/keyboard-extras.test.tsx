// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showKeyboard } from './show-keyboard';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function pianoKeyNames(): (string | null)[] {
  const group = screen.getByRole('group', { name: 'Piano keys' });
  return [...group.querySelectorAll('button')].map((key) => key.getAttribute('aria-label'));
}

function recordedNoteNames(): string[] {
  const list = screen.getByRole('list', { name: 'Recorded notes' });
  return [...list.querySelectorAll('li > span:first-child')].map((name) => name.textContent);
}

// Plays do, re and mi 4 one after another, each a quarter note long at 90.
async function recordThreeNotes() {
  await showKeyboard();
  const clock = { now: 1000 };
  vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
  for (const key of ['do 4', 're 4', 'mi 4']) {
    const pianoKey = screen.getByRole('button', { name: key });
    fireEvent.pointerDown(pianoKey, { pointerId: 1 });
    clock.now += 2000 / 3;
    fireEvent.pointerUp(pianoKey, { pointerId: 1 });
  }
}

test('the metronome counts in 3, 2, 1 in the status line, then clicks on each beat at the tempo', async () => {
  vi.useFakeTimers();
  const record = await showKeyboard([], 120);

  fireEvent.click(screen.getByRole('button', { name: 'Metronome' }));
  act(() => {
    vi.advanceTimersByTime(0);
  });
  expect(screen.getByRole('status').textContent).toBe('Recording starts in 3');
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  expect(screen.getByRole('status').textContent).toBe('Recording starts in 1');
  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(screen.getByRole('status').textContent).toMatch(/^Play the keys/);
  expect(record.played.map((click) => click.hz)).toEqual([880, 880, 880, 1760, 1760]);
});

test('the metronome clicks on past the beats booked at first, without counting in again', async () => {
  vi.useFakeTimers();
  const record = await showKeyboard([], 120);

  fireEvent.click(screen.getByRole('button', { name: 'Metronome' }));
  act(() => {
    vi.advanceTimersByTime(12_200);
  });

  expect(record.played).toHaveLength(25);
  expect(record.played.slice(3).every((click) => click.hz === 1760)).toBe(true);
  expect(screen.getByRole('status').textContent).toMatch(/^Play the keys/);
});

test('turning the metronome off stops its clicks', async () => {
  vi.useFakeTimers();
  const record = await showKeyboard([], 120);
  const metronome = screen.getByRole('button', { name: 'Metronome' });
  fireEvent.click(metronome);
  act(() => {
    vi.advanceTimersByTime(0);
  });

  fireEvent.click(metronome);
  act(() => {
    vi.advanceTimersByTime(5000);
  });

  expect(record.played).toHaveLength(1);
  expect(metronome.getAttribute('aria-pressed')).toBe('false');
});

test('Add a key adds a hertz key that plays its frequency', async () => {
  const record = await showKeyboard();
  fireEvent.click(screen.getByRole('button', { name: 'Add a key' }));
  const form = screen.getByRole('form', { name: 'Add a key' });

  fireEvent.click(within(form).getByRole('button', { name: 'Hertz' }));
  fireEvent.change(within(form).getByRole('spinbutton', { name: 'Hertz' }), {
    target: { value: '330' },
  });
  fireEvent.click(within(form).getByRole('button', { name: 'Add the key' }));
  fireEvent.pointerDown(screen.getByRole('button', { name: '330 Hz' }), { pointerId: 1 });

  expect(record.held[0]?.hz).toBe(330);
});

test('Add a key adds a piano key outside the keys shown, in its place low to high', async () => {
  await showKeyboard();
  fireEvent.click(screen.getByRole('button', { name: 'Add a key' }));
  const form = screen.getByRole('form', { name: 'Add a key' });

  fireEvent.change(within(form).getByRole('spinbutton', { name: 'Octave' }), {
    target: { value: '3' },
  });
  fireEvent.click(within(form).getByRole('button', { name: 'Add the key' }));

  expect(pianoKeyNames()[0]).toBe('do 3');
  expect(pianoKeyNames()).toHaveLength(25);
});

test('an added key is kept with the notes, so it comes back when the keyboard opens again', async () => {
  const record = await showKeyboard();
  fireEvent.click(screen.getByRole('button', { name: 'Add a key' }));
  const form = screen.getByRole('form', { name: 'Add a key' });
  fireEvent.click(within(form).getByRole('button', { name: 'Drum' }));
  fireEvent.click(within(form).getByRole('button', { name: /snare$/ }));
  fireEvent.click(screen.getByRole('option', { name: 'kick' }));
  fireEvent.click(within(form).getByRole('button', { name: 'Add the key' }));
  cleanup();

  await showKeyboard([], 90, undefined, record.kept.at(-1));

  expect(screen.getByRole('button', { name: 'kick' })).not.toBeNull();
});

test('Add puts a copy of a recorded note just after it', async () => {
  await recordThreeNotes();

  fireEvent.click(screen.getByRole('button', { name: 'Add a copy of note 2 after it' }));

  expect(recordedNoteNames()).toEqual(['do 4', 're 4', 're 4', 'mi 4']);
});
