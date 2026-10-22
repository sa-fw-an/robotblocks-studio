// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showKeyboard } from './show-keyboard';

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
