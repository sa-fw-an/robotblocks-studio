// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { isPlainObject } from '@rbs/plugin-api';
import type { ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock, NewBlock } from '../../tools/services';
import { changingKey, G_MAJOR_KEY, movableDoSemitones, PITCHES } from './pitches-stand-in';
import { showKeyboard } from './show-keyboard';

// The palette's music keyboard holds sol, fa, mi, re and do 4: the keyboard shows just those keys.
const DO_TO_SOL: FoundBlock[] = ['sol', 'fa', 'mi', 're', 'do'].map((name, index) => ({
  id: `p${String(index)}`,
  block: { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } },
}));

// Each recorded note as `words · length`, its length being the one picked in its list.
function recordedNotes(): string[] {
  const list = screen.getByRole('list', { name: 'Recorded notes' });
  return [...list.querySelectorAll('li')].map((note) => {
    const length = note.querySelector('select')?.selectedOptions[0]?.textContent;
    return `${note.querySelector('span')?.textContent ?? ''} · ${length ?? ''}`;
  });
}

function pianoKeyNames(): (string | null)[] {
  const group = screen.getByRole('group', { name: 'Piano keys' });
  return [...group.querySelectorAll('button')].map((key) => key.getAttribute('aria-label'));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// A press that lasts 2/3 of a second: a quarter note at 90 beats a minute.
function pressAQuarterNote(key: string): void {
  const clock = { now: 1000 };
  vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
  const pianoKey = screen.getByRole('button', { name: key });
  fireEvent.pointerDown(pianoKey, { pointerId: 1 });
  clock.now += 2000 / 3;
  fireEvent.pointerUp(pianoKey, { pointerId: 1 });
}

test('pressing a key sounds it until it is let go, and letting go records it with its length', async () => {
  const record = await showKeyboard();

  pressAQuarterNote('do 4');

  expect(record.held).toHaveLength(1);
  expect(record.released).toEqual(['music-keyboard/pitch 48']);
  expect(recordedNotes()).toEqual(['do 4 · 1/4']);
  expect(record.unsavedWork).toEqual([true]);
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

test('a connected MIDI keyboard plays the keys: MIDI note 60 is do 4', async () => {
  const input: Partial<MIDIInput> = { onmidimessage: null };
  vi.stubGlobal('navigator', {
    requestMIDIAccess: () => Promise.resolve({ inputs: new Map([['in', input]]) }),
  });
  await showKeyboard();

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Connect MIDI' }));
    await Promise.resolve();
  });
  act(() => {
    input.onmidimessage?.call(
      input as MIDIInput,
      { data: new Uint8Array([0x90, 60, 100]) } as MIDIMessageEvent,
    );
  });

  expect(screen.getByRole('button', { name: 'MIDI connected' })).not.toBeNull();
  expect(screen.getByRole('button', { name: 'do 4' }).getAttribute('aria-pressed')).toBe('true');
});

test('"Every tool that writes blocks undoes in one step": Make blocks writes the recording in one edit step', async () => {
  const record = await showKeyboard();
  pressAQuarterNote('mi 4');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toHaveLength(1);
  expect(record.written[0]?.map((block) => block.name)).toEqual(['music.set-tempo', 'music.note']);
  expect(record.unsavedWork.at(-1)).toBe(false);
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

test('a recorded note can take a new length from its list', async () => {
  await recordThreeNotes();

  fireEvent.change(screen.getByRole('combobox', { name: 'Length of note 2' }), {
    target: { value: '8' },
  });

  expect(recordedNotes()).toEqual(['do 4 · 1/4', 're 4 · 1/2', 'mi 4 · 1/4']);
});

test('Split cuts a note into two halves, and Delete takes a note out', async () => {
  await recordThreeNotes();

  fireEvent.click(screen.getByRole('button', { name: 'Split note 1 in two' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete note 4' }));

  expect(recordedNotes()).toEqual(['do 4 · 1/8', 'do 4 · 1/8', 're 4 · 1/4']);
});

test('Make blocks writes the table as it is shown, edits and all', async () => {
  const record = await recordThreeNotes();
  fireEvent.click(screen.getByRole('button', { name: 'Delete note 2' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Length of note 1' }), {
    target: { value: '2' },
  });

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
