// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { isPlainObject } from '@rbs/plugin-api';
import type { NewBlock, ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock } from '../../tools/services';
import {
  changingKey,
  F_MAJOR_KEY,
  G_MAJOR_KEY,
  movableDoSemitones,
  PITCHES,
} from './pitches-stand-in';
import { pressAQuarterNote, recordedNotes } from './press-keys';
import { showKeyboard } from './show-keyboard';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The palette's music keyboard holds sol, fa, mi, re and do 4: the keyboard shows just those keys.
const DO_TO_SOL: FoundBlock[] = ['sol', 'fa', 'mi', 're', 'do'].map((name, index) => ({
  id: `p${String(index)}`,
  block: { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } },
}));

function pianoKeyNames(): (string | null)[] {
  const group = screen.getByRole('group', { name: 'Piano keys' });
  return [...group.querySelectorAll('button')].map((key) => key.getAttribute('aria-label'));
}

test('Make blocks writes the recording in one edit step', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('mi 4');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.shown).toEqual(['new1']);
  expect(record.written[0]?.map((block) => block.name)).toEqual(['music.set-tempo', 'music.note']);
});

// The pitch slot inside the first recorded note that Make blocks wrote.
function firstWrittenSlot(written: NewBlock[][]): ProjectSlotValue | undefined {
  return written[0]?.[1]?.inside?.do?.[0]?.slots?.pitch;
}

function asPitch(slot: ProjectSlotValue | undefined) {
  if (!isPlainObject(slot) || !('name' in slot) || !('octave' in slot)) return undefined;
  const { name, octave } = slot;
  return typeof name === 'string' && typeof octave === 'number' ? { name, octave } : undefined;
}

test('in F major a black key is written as B flat, not A sharp', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('ti♭ 4');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(firstWrittenSlot(record.written)).toEqual({ name: 'Bb', octave: 4 });
});

test('with movable do on, the written pitch plays the hertz the key played', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('ti♭ 4');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  const pitch = asPitch(firstWrittenSlot(record.written)) ?? { name: '', octave: 0 };
  const semitones = movableDoSemitones(pitch) ?? 0;
  expect(PITCHES.hertzOfSemitones(semitones)).toBe(record.held[0]?.hz);
});

test('in F major the black key below B is named ti flat, as it is written, on the key and in the recording', async () => {
  await showKeyboard();

  pressAQuarterNote('ti♭ 4');

  expect(pianoKeyNames()).toContain('ti♭ 4');
  expect(pianoKeyNames()).not.toContain('la♯ 4');
  expect(recordedNotes()).toEqual(['ti♭ 4 · 1/4']);
});

test('in G major the black key above F is still named fa sharp', async () => {
  await showKeyboard([], 90, G_MAJOR_KEY);

  expect(pianoKeyNames()).toContain('fa♯ 4');
});

test('changing the key to F major while the keyboard is open names the black key la♯ 4 again as ti♭ 4', async () => {
  const { key, changeToFMajor } = changingKey();
  await showKeyboard([], 90, key);
  pressAQuarterNote('la♯ 4');

  act(changeToFMajor);

  expect(pianoKeyNames()).toContain('ti♭ 4');
  expect(pianoKeyNames()).not.toContain('la♯ 4');
  expect(recordedNotes()).toEqual(['ti♭ 4 · 1/4']);
});

test('with an empty mouth the keyboard shows two octaves of keys from do 4', async () => {
  await showKeyboard();

  expect(pianoKeyNames()).toHaveLength(24);
  expect(pianoKeyNames()[0]).toBe('do 4');
});

test('the pitch blocks in its mouth decide the keys: do to sol shows only those five', async () => {
  await showKeyboard(DO_TO_SOL);

  expect(pianoKeyNames()).toEqual(['do 4', 're 4', 'mi 4', 'fa 4', 'sol 4']);
});

test('the row of keys tells its CSS how many white keys wide it is, so a phone keeps every key 44 px wide', async () => {
  await showKeyboard(DO_TO_SOL);

  const row = screen.getByRole('button', { name: 'do 4' }).parentElement;

  expect(row?.style.getPropertyValue('--music-keyboard-white-keys')).toBe('5');
});

test('Octave up moves the keys from the mouth an octave higher too', async () => {
  await showKeyboard(DO_TO_SOL);

  fireEvent.click(screen.getByRole('button', { name: 'Octave up' }));

  expect(pianoKeyNames()).toEqual(['do 5', 're 5', 'mi 5', 'fa 5', 'sol 5']);
});

test('a set-instrument in its mouth is the instrument the keys play', async () => {
  const record = await showKeyboard([
    { id: 'i1', block: { name: 'music.set-instrument', slots: { instrument: 'sound.violin' } } },
  ]);

  pressAQuarterNote('do 4');

  expect(record.held[0]?.instrument).toBe('sound.violin');
});

test('hertz and drum blocks in its mouth add keys that play their sound', async () => {
  const record = await showKeyboard([
    { id: 'h1', block: { name: 'music.hertz', slots: { hz: 440 } } },
    { id: 'd1', block: { name: 'drums.play-drum', slots: { drum: 'snare' } } },
  ]);

  const extraKeys = screen.getByRole('group', { name: 'Hertz and drum keys' });
  fireEvent.pointerDown(screen.getByRole('button', { name: '440 Hz' }), { pointerId: 1 });
  fireEvent.pointerDown(screen.getByRole('button', { name: 'snare' }), { pointerId: 2 });

  expect(extraKeys.querySelectorAll('button')).toHaveLength(2);
  expect(screen.queryByRole('group', { name: 'Piano keys' })).toBeNull();
  expect(record.held[0]?.hz).toBe(440);
  expect(record.hits[0]?.instrument).toBe('drums.snare');
});

test('a drum key is named as the drum blocks name it', async () => {
  await showKeyboard([{ id: 'd1', block: { name: 'drums.play-drum', slots: { drum: 'hi-hat' } } }]);

  expect(screen.getByRole('button', { name: 'hi hat' })).toBeTruthy();
});

test('with the drums plugin off, drum keys are left out, and a mouth of only drums shows the piano keys, until it is on', async () => {
  const drum: FoundBlock = {
    id: 'd1',
    block: { name: 'drums.play-drum', slots: { drum: 'snare' } },
  };
  const kept = { notes: [], keys: [{ kind: 'drum', drum: 'kick' }], bpm: 90 };

  const drums: string[] = [];
  await showKeyboard([drum], 90, F_MAJOR_KEY, kept, drums);

  expect(pianoKeyNames()).toHaveLength(24);
  expect(screen.queryByRole('button', { name: 'snare' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'kick' })).toBeNull();

  // Switched on while the tool is open: the keys of the mouth and the added ones come together.
  drums.push('drums.snare', 'drums.kick');
  fireEvent.click(screen.getByRole('button', { name: 'Octave up' }));

  expect(screen.getByRole('button', { name: 'snare' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'kick' })).toBeTruthy();
});
