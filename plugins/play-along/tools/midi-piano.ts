/** What a MIDI piano tells: a key by its semitones above C0, and when it moved, in milliseconds on the page's clock. */
export type MidiListener = {
  press: (key: number, at: number) => void;
  release: (key: number) => void;
  // How many pianos are plugged in, at the start and whenever one comes or goes.
  countPianos: (count: number) => void;
};

const KIND_MASK = 0xf0;
const KEY_DOWN = 0x90;
const KEY_UP = 0x80;
// MIDI counts its keys from C an octave below C0.
const KEYS_BELOW_C0 = 12;

function hearPiano({ data, timeStamp }: MIDIMessageEvent, listener: MidiListener): void {
  const [message = 0, key = 0, strength = 0] = data ?? [];
  const kind = message & KIND_MASK;
  // Many pianos send a key let go as a press with no strength.
  const isPress = kind === KEY_DOWN && strength > 0;
  if (isPress) listener.press(key - KEYS_BELOW_C0, timeStamp);
  else if (kind === KEY_DOWN || kind === KEY_UP) listener.release(key - KEYS_BELOW_C0);
}

/** Listens to every MIDI piano, now and plugged in later. Gives back a function that stops it, or undefined when the browser or the person said no. */
export async function listenToMidi(listener: MidiListener): Promise<(() => void) | undefined> {
  const access = await navigator.requestMIDIAccess().catch(() => undefined);
  if (access === undefined) return undefined;
  const listenToAll = () => {
    const pianos = [...access.inputs.values()].filter(({ state }) => state === 'connected');
    for (const piano of pianos) {
      piano.onmidimessage = (event) => {
        hearPiano(event, listener);
      };
    }
    listener.countPianos(pianos.length);
  };
  listenToAll();
  access.onstatechange = listenToAll;
  return () => {
    access.onstatechange = null;
    for (const piano of access.inputs.values()) piano.onmidimessage = null;
  };
}

/** Whether this person already let the app hear MIDI, so the tool can listen without asking. */
export async function isMidiAllowed(): Promise<boolean> {
  if (!('requestMIDIAccess' in navigator) || !('permissions' in navigator)) return false;
  // A browser that doesn't know this permission throws; then the button asks.
  const answer = await navigator.permissions.query({ name: 'midi' }).catch(() => undefined);
  return answer?.state === 'granted';
}
