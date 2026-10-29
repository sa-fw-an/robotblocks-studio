import { useEffect, useRef, useState } from 'react';
import { pitchKey } from './tool-keys';
import type { ToolKey } from './tool-keys';

/** What a MIDI keyboard's keys do: the same as the on-screen keys. */
export type KeyHands = {
  pressKey: (key: ToolKey) => void;
  releaseKey: (key: ToolKey) => void;
};

/** Where Web MIDI is: missing (Safari, iPad), not asked yet, connected, or refused or with no device. */
export type MidiState = 'missing' | 'ready' | 'connected' | 'unavailable';

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const STATUS_KIND = 0xf0;
// MIDI note 12 is C0, so MIDI's middle C, 60, is C4 (v3 musickeyboard.js).
const MIDI_C0 = 12;

// Note on with no velocity is a note off, as many keyboards send it.
function hearMessage(data: Uint8Array | null, hands: KeyHands): void {
  if (data === null) return;
  const [status = 0, note = 0, velocity = 0] = data;
  const kind = status & STATUS_KIND;
  if (kind === NOTE_ON && velocity > 0) hands.pressKey(pitchKey(note - MIDI_C0));
  else if (kind === NOTE_OFF || kind === NOTE_ON) hands.releaseKey(pitchKey(note - MIDI_C0));
}

/** Web MIDI input, when the browser has it: the keyboard asks only when the user presses Connect (11 §6.1). */
export function useMidi(hands: KeyHands) {
  const [state, setState] = useState<MidiState>(() =>
    'requestMIDIAccess' in navigator ? 'ready' : 'missing',
  );
  const handsNow = useRef(hands);
  handsNow.current = hands;
  const inputs = useRef<MIDIInput[]>([]);
  useEffect(
    () => () => {
      for (const input of inputs.current) input.onmidimessage = null;
    },
    [],
  );
  return {
    state,
    connect: async () => {
      // Refused, or no device: the on-screen keys still work, and the button says so.
      const access = await navigator.requestMIDIAccess().catch(() => undefined);
      inputs.current = access === undefined ? [] : [...access.inputs.values()];
      for (const input of inputs.current) {
        input.onmidimessage = (event) => {
          hearMessage(event.data, handsNow.current);
        };
      }
      setState(inputs.current.length > 0 ? 'connected' : 'unavailable');
    },
  };
}
