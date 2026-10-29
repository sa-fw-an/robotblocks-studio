// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { FoundBlock } from '../../tools/services';
import { showKeyboard } from './show-keyboard';

// v3's music keyboard macro holds sol, fa, mi, re and do 4: the keyboard shows just those keys.
const DO_TO_SOL: FoundBlock[] = ['sol', 'fa', 'mi', 're', 'do'].map((name, index) => ({
  id: `p${String(index)}`,
  block: { name: 'music.pitch', slots: { pitch: { name, octave: 4 } } },
}));

function pianoKeyNames(): (string | null)[] {
  const group = screen.getByRole('group', { name: 'Piano keys' });
  return [...group.querySelectorAll('button')].map((key) => key.getAttribute('aria-label'));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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

test('pressing a key plays it, and letting go records it with its length', async () => {
  const record = await showKeyboard();

  pressAQuarterNote('do 4');

  expect(record.played).toHaveLength(1);
  expect(screen.getByRole('list', { name: 'Recorded notes' }).textContent).toBe('do 4 · 1/4');
  expect(record.unsavedWork).toEqual([true]);
});

test('the computer keys play too, by their place on the keyboard', async () => {
  const record = await showKeyboard();

  fireEvent.keyDown(screen.getByRole('group', { name: 'Piano keys' }), { code: 'KeyW' });

  expect(screen.getByRole('button', { name: 'do♯ 4' }).getAttribute('aria-pressed')).toBe('true');
  expect(record.played).toHaveLength(1);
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
  expect(record.played[0]?.hz).toBe(440);
  expect(record.hits[0]?.instrument).toBe('drums.snare');
});
