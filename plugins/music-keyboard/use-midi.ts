import { useEffect, useRef, useState } from 'react';
import { pitchKey } from './tool-keys';
import type { KeyHands } from './tool-keys';

/** Where Web MIDI is: missing (Safari, iPad), not asked yet, connected, or refused or with no device. */
export type MidiState = 'missing' | 'ready' | 'connected' | 'unavailable';

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const STATUS_KIND = 0xf0;
// MIDI note 12 is C0, so MIDI's middle C, 60, is C4.
const MIDI_C0 = 12;

// The tool is drawn again after an undo, which must not disconnect the keyboard, so the page remembers it.
let wasConnected = false;

// Note on with no velocity is a note off, as many keyboards send it.
function hearMessage(data: Uint8Array | null, hands: KeyHands): void {
  if (data === null) return;
  const [status = 0, note = 0, velocity = 0] = data;
  const kind = status & STATUS_KIND;
  if (kind === NOTE_ON && velocity > 0) hands.pressKey(pitchKey(note - MIDI_C0));
  else if (kind === NOTE_OFF || kind === NOTE_ON) hands.releaseKey(pitchKey(note - MIDI_C0));
}

/** Web MIDI input, when the browser has it: the keyboard asks only when the user presses Connect. */
export function useMidi(hands: KeyHands) {
  const [state, setState] = useState<MidiState>(() =>
    'requestMIDIAccess' in navigator ? 'ready' : 'missing',
  );
  const handsNow = useRef(hands);
  handsNow.current = hands;
  const inputs = useRef<MIDIInput[]>([]);
  const isOpen = useRef(true);
  const connect = async () => {
    // Refused, or no device: the on-screen keys still work, and the button says so.
    const access = await navigator.requestMIDIAccess().catch(() => undefined);
    // The tool may have closed while the browser asked.
    if (!isOpen.current) return;
    inputs.current = access === undefined ? [] : [...access.inputs.values()];
    for (const input of inputs.current) {
      input.onmidimessage = (event) => {
        hearMessage(event.data, handsNow.current);
      };
    }
    wasConnected = inputs.current.length > 0;
    setState(wasConnected ? 'connected' : 'unavailable');
  };
  useEffect(() => {
    isOpen.current = true;
    if (wasConnected && state === 'ready') void connect();
    return () => {
      isOpen.current = false;
      for (const input of inputs.current) input.onmidimessage = null;
    };
  }, []);
  return { state, connect };
}
