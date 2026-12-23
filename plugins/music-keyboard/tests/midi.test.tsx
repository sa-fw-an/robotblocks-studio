// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { showKeyboard } from './show-keyboard';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function plugIn(inputs: Map<string, Partial<MIDIInput>>): void {
  vi.stubGlobal('navigator', { requestMIDIAccess: () => Promise.resolve({ inputs }) });
}

async function pressMidi(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
    await Promise.resolve();
  });
}

// First, as the page remembers a connection for the tests after it.
test('a tool closed while the browser asks about MIDI does not listen to the keyboard', async () => {
  const input: Partial<MIDIInput> = { onmidimessage: null };
  plugIn(new Map([['in', input]]));
  const { unmount } = await showKeyboard();
  fireEvent.click(screen.getByRole('button', { name: 'Connect MIDI' }));
  unmount();

  await act(() => Promise.resolve());

  expect(input.onmidimessage).toBeNull();
});

test('with no device found, the button can be pressed again once one is plugged in', async () => {
  const inputs = new Map<string, Partial<MIDIInput>>();
  plugIn(inputs);
  await showKeyboard();
  await pressMidi('Connect MIDI');

  inputs.set('in', { onmidimessage: null });
  await pressMidi('No MIDI keyboard found');

  expect(screen.getByRole('button', { name: 'MIDI connected' })).not.toBeNull();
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

test('a keyboard drawn again, as after an undo, is still connected to MIDI', async () => {
  plugIn(new Map([['in', { onmidimessage: null }]]));
  const { unmount } = await showKeyboard();
  await pressMidi('Connect MIDI');
  unmount();

  await showKeyboard();

  expect(await screen.findByRole('button', { name: 'MIDI connected' })).not.toBeNull();
});
