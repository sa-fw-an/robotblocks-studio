/** A sound and its General MIDI numbers, programs or drum keys: the one a file gets, and those that read back as it. */
type MidiSound = { instrument: string; midi?: { writes: number; reads: readonly number[] } };

// A program or key we have nothing for plays as the piano or the kick, General MIDI's first
// program and its bass drum; an instrument or drum with none writes them too.
const DEFAULT_INSTRUMENT = 'sound.piano';
const DEFAULT_PROGRAM = 0;
const DEFAULT_DRUM = 'drums.kick';
const DEFAULT_DRUM_KEY = 36;

function numbersOf(sounds: readonly MidiSound[], instrument: string) {
  return sounds.find((sound) => sound.instrument === instrument)?.midi;
}

function readerOf(sounds: readonly MidiSound[], midiNumber: number): string | undefined {
  return sounds.find((sound) => sound.midi?.reads.includes(midiNumber))?.instrument;
}

/** The General MIDI program an instrument plays as, like 40 for `sound.violin`. */
export function programOf(instruments: readonly MidiSound[], instrument: string): number {
  return numbersOf(instruments, instrument)?.writes ?? DEFAULT_PROGRAM;
}

/** The General MIDI drum key a drum plays as, like 38 for `drums.snare`. */
export function midiDrumKey(drums: readonly MidiSound[], instrument: string): number {
  return numbersOf(drums, instrument)?.writes ?? DEFAULT_DRUM_KEY;
}

/** Our instrument for a General MIDI program, like `sound.violin` for 40. */
export function instrumentOf(instruments: readonly MidiSound[], program: number): string {
  return readerOf(instruments, program) ?? DEFAULT_INSTRUMENT;
}

/** Our drum for a General MIDI drum key, like `drums.snare` for 38. */
export function drumOf(drums: readonly MidiSound[], key: number): string {
  return readerOf(drums, key) ?? DEFAULT_DRUM;
}

/** Our drum for a key in a notation file: the drum placed at the note's line when it writes or reads that key, else `drumOf`. */
export function drumOfKeyAt(drums: readonly MidiSound[], key: number, placed: string): string {
  const placedKeys = numbersOf(drums, placed);
  const isItsKey = placedKeys?.writes === key || placedKeys?.reads.includes(key) === true;
  return isItsKey ? placed : drumOf(drums, key);
}
