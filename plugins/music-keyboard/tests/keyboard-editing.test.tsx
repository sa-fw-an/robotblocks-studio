// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { pressAQuarterNote, recordedNotes } from './press-keys';
import { showKeyboard } from './show-keyboard';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function pianoKey(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

function pickInstrument(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: /^Instrument/ }));
  fireEvent.click(screen.getByRole('option', { name }));
}

test('the picked instrument plays the keys, is written round the notes, and comes back', async () => {
  const record = await showKeyboard();

  pickInstrument('piano');
  pressAQuarterNote('do 4');
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.held[0]?.instrument).toBe('sound.piano');
  expect(record.written[0]?.[1]).toMatchObject({
    name: 'music.set-instrument',
    slots: { instrument: 'sound.piano' },
  });
  cleanup();
  const again = await showKeyboard([], 90, undefined, record.kept.at(-1));
  pressAQuarterNote('do 4');
  expect(again.held[0]?.instrument).toBe('sound.piano');
});

test('Rest, or the computer key Z, adds a quarter rest after the notes', async () => {
  await showKeyboard();
  pressAQuarterNote('do 4');

  fireEvent.click(screen.getByRole('button', { name: 'Add a rest' }));
  fireEvent.keyDown(pianoKey('do 4'), { code: 'KeyZ', key: 'z' });

  expect(recordedNotes()).toEqual(['do 4 · 1/4', 'rest · 1/4', 'rest · 1/4']);
});

test('a picked note takes the next key played, for the same length', async () => {
  await showKeyboard();
  pressAQuarterNote('do 4');

  fireEvent.click(screen.getByRole('button', { name: 'do 4, play new keys for note 1' }));
  expect(screen.getByRole('status').textContent).toContain('chord for note 1');
  pressAQuarterNote('sol 4');

  expect(recordedNotes()).toEqual(['sol 4 · 1/4']);
});

test('Rest makes a picked note a rest, and the next key is a new note', async () => {
  await showKeyboard();
  pressAQuarterNote('do 4');
  fireEvent.click(screen.getByRole('button', { name: 'do 4, play new keys for note 1' }));

  fireEvent.click(screen.getByRole('button', { name: 'Add a rest' }));
  pressAQuarterNote('re 4');

  expect(recordedNotes()).toEqual(['rest · 1/4', 're 4 · 1/4']);
});

test('Escape leaves a picked note as it is, and the next key is a new note', async () => {
  await showKeyboard();
  pressAQuarterNote('do 4');
  const note = screen.getByRole('button', { name: 'do 4, play new keys for note 1' });
  fireEvent.click(note);

  // `fireEvent` gives false when the press was used, so the tool window doesn't close.
  expect(fireEvent.keyDown(note, { key: 'Escape' })).toBe(false);
  pressAQuarterNote('re 4');

  expect(recordedNotes()).toEqual(['do 4 · 1/4', 're 4 · 1/4']);
});

test('after Make blocks, the edits are written over the same blocks', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('do 4');
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  fireEvent.click(screen.getByRole('button', { name: 'Add a rest' }));
  fireEvent.click(screen.getByRole('button', { name: 'Update blocks' }));

  expect(record.writtenOver).toEqual([[], ['new1']]);
  expect(record.applied).toHaveLength(2);
  expect(screen.getByRole('status').textContent).toContain('Updated the note blocks');
});

test('Enter or Space holds the piano key that has focus until it is let go', async () => {
  const record = await showKeyboard();

  fireEvent.keyDown(pianoKey('mi 4'), { key: ' ' });
  expect(pianoKey('mi 4').getAttribute('aria-pressed')).toBe('true');
  fireEvent.keyUp(pianoKey('mi 4'), { key: ' ' });

  expect(record.released).toEqual(['music-keyboard/pitch 52']);
  expect(recordedNotes()).toHaveLength(1);
});

test('the arrows move from key to key, and only one key of the row is a Tab stop', async () => {
  await showKeyboard();
  pianoKey('do 4').focus();

  fireEvent.keyDown(pianoKey('do 4'), { key: 'ArrowRight' });
  const second = document.activeElement;
  fireEvent.keyDown(second ?? document.body, { key: 'End' });

  expect(second).toBe(pianoKey('re♭ 4'));
  expect(document.activeElement).toBe(pianoKey('ti 5'));
  const keys = screen.getByRole('group', { name: 'Piano keys' }).querySelectorAll('button');
  expect([...keys].filter((key) => key.tabIndex === 0)).toEqual([pianoKey('ti 5')]);
});

test("a screen reader's press plays the key for one beat", async () => {
  vi.useFakeTimers();
  const record = await showKeyboard([], 120);

  fireEvent.click(pianoKey('do 4'), { detail: 0 });
  act(() => {
    vi.advanceTimersByTime(500);
  });

  expect(record.released).toEqual(['music-keyboard/pitch 48']);
  expect(recordedNotes()).toEqual(['do 4 · 1/4']);
});
