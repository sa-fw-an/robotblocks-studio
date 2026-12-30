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

test('pressing a key sounds it until it is let go, and letting go records it with its length', async () => {
  const record = await showKeyboard();

  pressAQuarterNote('do 4');

  expect(record.held).toHaveLength(1);
  expect(record.released).toEqual(['music-keyboard/pitch 48']);
  expect(recordedNotes()).toEqual(['do 4 · 1/4']);
});

test('Play plays each recorded note for its length, as the written blocks will', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('do 4');
  vi.useFakeTimers();

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
  act(() => {
    vi.advanceTimersByTime(0);
  });

  expect(record.played.map((note) => note.length)).toEqual([2 / 3]);
});

test('the computer keys play too, by their place on the keyboard', async () => {
  const record = await showKeyboard();

  fireEvent.keyDown(screen.getByRole('group', { name: 'Piano keys' }), { code: 'KeyW' });

  expect(screen.getByRole('button', { name: 're♭ 4' }).getAttribute('aria-pressed')).toBe('true');
  expect(record.held).toHaveLength(1);
});

test('the piano has its low keys at the left in every language', async () => {
  await showKeyboard();

  const piano = screen.getByRole('group', { name: 'Piano keys' });
  expect(piano.closest('[dir]')?.getAttribute('dir')).toBe('ltr');
});

test('Octave up moves every key an octave higher', async () => {
  await showKeyboard();

  fireEvent.click(screen.getByRole('button', { name: 'Octave up' }));

  expect(screen.getByRole('button', { name: 'do 5' })).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'do 4' })).toBeNull();
});

test('where the browser has no Web MIDI, there is no MIDI button: only the on-screen keys', async () => {
  await showKeyboard();

  expect(screen.queryByRole('button', { name: 'Connect MIDI' })).toBeNull();
});

// Plays do, re and mi 4 one after another, each a quarter note long at 90.
async function recordThreeNotes() {
  const record = await showKeyboard();
  const clock = { now: 1000 };
  vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
  for (const key of ['do 4', 're 4', 'mi 4']) {
    const pianoKey = screen.getByRole('button', { name: key });
    fireEvent.pointerDown(pianoKey, { pointerId: 1 });
    clock.now += 2000 / 3;
    fireEvent.pointerUp(pianoKey, { pointerId: 1 });
  }
  return record;
}

function pickLength(listName: string, length: string): void {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${listName}\\b`) }));
  fireEvent.click(screen.getByRole('option', { name: length }));
}

test('a recorded note can take a new length from its list', async () => {
  await recordThreeNotes();

  pickLength('Length of note 2', '1/2');

  expect(recordedNotes()).toEqual(['do 4 · 1/4', 're 4 · 1/2', 'mi 4 · 1/4']);
});

test('Split cuts a note into two halves, and Delete takes a note out', async () => {
  await recordThreeNotes();

  fireEvent.click(screen.getByRole('button', { name: 'Split note 1 in two' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete note 4' }));

  expect(recordedNotes()).toEqual(['do 4 · 1/8', 'do 4 · 1/8', 're 4 · 1/4']);
});

test('after Make blocks the status line says what it made and that undo takes them back', async () => {
  await recordThreeNotes();

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Made the note blocks. Undo takes them back.',
  );
});

test('Make blocks writes the table as it is shown, edits and all', async () => {
  const record = await recordThreeNotes();
  fireEvent.click(screen.getByRole('button', { name: 'Delete note 2' }));
  pickLength('Length of note 1', '1/8');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  const notes = record.written[0]?.slice(1) ?? [];
  expect(notes.map((block) => block.slots?.value)).toEqual(['1/8', '1/4']);
  expect(notes.map((block) => block.inside?.do?.[0]?.slots?.pitch)).toEqual([
    { name: 'C', octave: 4 },
    { name: 'E', octave: 4 },
  ]);
});

test('the tempo box starts at the project tempo', async () => {
  await showKeyboard([], 120);

  expect(screen.getByRole('spinbutton', { name: 'Tempo (beats per minute)' })).toHaveProperty(
    'value',
    '120',
  );
});

test('a set-tempo in the tool block sets the tempo box, not the project tempo', async () => {
  const setTempo = { name: 'music.set-tempo', slots: { bpm: 72, 'beat-value': '1/4' } };
  await showKeyboard([{ id: 't1', block: setTempo }], 120);

  expect(screen.getByRole('spinbutton', { name: 'Tempo (beats per minute)' })).toHaveProperty(
    'value',
    '72',
  );
});

test('the recorded notes are kept: closing the keyboard and opening it again from its block brings them back', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('do 4');
  cleanup();

  await showKeyboard([], 90, undefined, record.kept.at(-1));

  expect(recordedNotes()).toEqual(['do 4 · 1/4']);
});

test('a computer key let go after Octave up still lets go of the key it played', async () => {
  const record = await showKeyboard();
  const keys = screen.getByRole('group', { name: 'Piano keys' });
  fireEvent.keyDown(keys, { code: 'KeyA' });

  fireEvent.click(screen.getByRole('button', { name: 'Octave up' }));
  fireEvent.keyUp(screen.getByRole('group', { name: 'Piano keys' }), { code: 'KeyA' });

  expect(record.released).toEqual(['music-keyboard/pitch 48']);
});

test('closing the keyboard while a key is held lets go of its sound', async () => {
  const record = await showKeyboard();
  fireEvent.pointerDown(screen.getByRole('button', { name: 'do 4' }), { pointerId: 1 });

  record.unmount();

  expect(record.released).toEqual(['music-keyboard/pitch 48']);
});

test('a held key is let go when the window loses focus', async () => {
  const record = await showKeyboard();
  fireEvent.pointerDown(screen.getByRole('button', { name: 'do 4' }), { pointerId: 1 });

  fireEvent.blur(window);

  expect(record.released).toEqual(['music-keyboard/pitch 48']);
  expect(recordedNotes()).toHaveLength(1);
});

test('a computer key held when focus leaves the keyboard is let go, and plays again on its next press', async () => {
  const record = await showKeyboard();
  const keys = screen.getByRole('group', { name: 'Piano keys' });
  fireEvent.keyDown(keys, { code: 'KeyA' });

  fireEvent.focusOut(keys, { relatedTarget: null });
  fireEvent.keyDown(keys, { code: 'KeyA' });

  expect(record.released).toEqual(['music-keyboard/pitch 48']);
  expect(record.held).toHaveLength(2);
});

test('Play is the first and only main action, and waits until a note is recorded', async () => {
  await showKeyboard();

  const main = document.querySelector('.rbs-tool-actions button');

  expect(main?.textContent).toBe('Play');
  expect(document.querySelectorAll('.rbs-tool-main')).toHaveLength(1);
  expect(main).toHaveProperty('disabled', true);
});

test('the status line says how to start, then how many notes are recorded', async () => {
  await showKeyboard();
  expect(screen.getByRole('status').textContent).toMatch(/^Play the keys to record notes/);

  pressAQuarterNote('do 4');

  expect(screen.getByRole('status').textContent).toBe('1 note recorded');
});

test('Clear, in the more menu, takes away every recorded note', async () => {
  await showKeyboard();
  pressAQuarterNote('do 4');

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));

  expect(screen.queryByRole('list', { name: 'Recorded notes' })).toBeNull();
});

test('120 can be typed into the tempo box one digit at a time, and a tempo out of range goes back', async () => {
  await showKeyboard([], 90);
  const box = screen.getByRole<HTMLInputElement>('spinbutton', {
    name: 'Tempo (beats per minute)',
  });

  fireEvent.change(box, { target: { value: '1' } });
  expect(box.value).toBe('1');
  fireEvent.change(box, { target: { value: '120' } });
  fireEvent.blur(box);
  fireEvent.change(box, { target: { value: '5' } });
  fireEvent.blur(box);

  expect(box.value).toBe('120');
});

test('after Clear while the notes play, Stop can still be pressed', async () => {
  await recordThreeNotes();
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Clear' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }));

  expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', true);
});

test('changing a note after Make blocks takes the made words away', async () => {
  await recordThreeNotes();
  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  pickLength('Length of note 2', '1/2');

  expect(screen.getByRole('status').textContent).toBe('3 notes recorded');
});
