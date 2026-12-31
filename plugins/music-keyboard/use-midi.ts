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

type NoteHands = { press: (note: number) => void; release: (note: number) => void };

// Note on with no velocity is a note off, as many keyboards send it.
function hearMessage(data: Uint8Array | null, { press, release }: NoteHands): void {
  if (data === null) return;
  const [status = 0, note = 0, velocity = 0] = data;
  const kind = status & STATUS_KIND;
  if (kind === NOTE_ON && velocity > 0) press(note);
  else if (kind === NOTE_OFF || kind === NOTE_ON) release(note);
}

// Hears every MIDI keyboard, now and plugged in later. Gives back a stop.
function listenToAll(
  access: MIDIAccess,
  hands: NoteHands,
  countInputs: (count: number) => void,
): () => void {
  const listen = () => {
    const inputs = [...access.inputs.values()].filter(({ state }) => state !== 'disconnected');
    for (const input of inputs) {
      input.onmidimessage = (event) => {
        hearMessage(event.data, hands);
      };
    }
    countInputs(inputs.length);
  };
  listen();
  access.onstatechange = listen;
  return () => {
    access.onstatechange = null;
    for (const input of access.inputs.values()) input.onmidimessage = null;
  };
}

// The MIDI notes held now. An unplugged keyboard sends no note off, so `releaseAll` does it.
function useHeldNotes(hands: KeyHands) {
  const handsNow = useRef(hands);
  handsNow.current = hands;
  const held = useRef(new Set<number>());
  const release = (note: number) => {
    held.current.delete(note);
    handsNow.current.releaseKey(pitchKey(note - MIDI_C0));
  };
  return {
    press: (note: number) => {
      held.current.add(note);
      handsNow.current.pressKey(pitchKey(note - MIDI_C0));
    },
    release,
    releaseAll: () => {
      held.current.forEach(release);
    },
  };
}

/** Web MIDI input, when the browser has it: the keyboard asks only when the user presses Connect. */
export function useMidi(hands: KeyHands) {
  const [state, setState] = useState<MidiState>(() =>
    'requestMIDIAccess' in navigator ? 'ready' : 'missing',
  );
  const notes = useHeldNotes(hands);
  const inputCount = useRef(0);
  const stopListening = useRef<() => void>(() => undefined);
  const isOpen = useRef(true);
  const countInputs = (count: number) => {
    if (count < inputCount.current) notes.releaseAll();
    inputCount.current = count;
    if (count > 0) wasConnected = true;
    setState(count > 0 ? 'connected' : 'unavailable');
  };
  const connect = async () => {
    // Refused, or no device: the on-screen keys still work, and the button says so.
    const access = await navigator.requestMIDIAccess().catch(() => undefined);
    // The tool may have closed while the browser asked.
    if (!isOpen.current) return;
    stopListening.current();
    if (access === undefined) setState('unavailable');
    else stopListening.current = listenToAll(access, notes, countInputs);
  };
  useEffect(() => {
    isOpen.current = true;
    if (wasConnected && state === 'ready') void connect();
    return () => {
      isOpen.current = false;
      stopListening.current();
    };
  }, []);
  return { state, connect };
}
