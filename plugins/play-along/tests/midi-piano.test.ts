import { afterEach, expect, test, vi } from 'vitest';
import { listenToMidi } from '../tools/midi-piano';

const KEY_DOWN = 0x90;
const KEY_UP = 0x80;
const MIDI_MIDDLE_C = 60;

type FakePiano = { state: string; onmidimessage: ((event: object) => void) | null };

afterEach(() => {
  vi.unstubAllGlobals();
});

// Listens to one plugged-in piano, and keeps what it tells.
async function listenToPiano() {
  const piano: FakePiano = { state: 'connected', onmidimessage: null };
  const access = { inputs: new Map([['piano', piano]]), onstatechange: null };
  vi.stubGlobal('navigator', { requestMIDIAccess: () => Promise.resolve(access) });
  const told: string[] = [];
  const stop = await listenToMidi({
    press: (key) => told.push(`press ${String(key)}`),
    release: (key) => told.push(`release ${String(key)}`),
    countPianos: (count) => told.push(`${String(count)} plugged in`),
  });
  const send = (...data: number[]) => piano.onmidimessage?.({ data, timeStamp: 0 });
  return { told, send, stop };
}

test('a key pressed with no strength is a key let go, as many pianos send it', async () => {
  const { told, send } = await listenToPiano();

  send(KEY_DOWN, MIDI_MIDDLE_C, 80);
  send(KEY_DOWN, MIDI_MIDDLE_C, 0);
  send(KEY_UP, MIDI_MIDDLE_C, 0);

  expect(told).toEqual(['1 plugged in', 'press 48', 'release 48', 'release 48']);
});

test('a stopped listener hears no more keys', async () => {
  const { told, send, stop } = await listenToPiano();

  stop?.();
  send(KEY_DOWN, MIDI_MIDDLE_C, 80);

  expect(told).toEqual(['1 plugged in']);
});
