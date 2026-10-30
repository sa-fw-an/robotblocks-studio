import type { Recording } from './services';

const A4_HZ = 440;
const A4_KEY = 69;
const KEYS_PER_OCTAVE = 12;
const CENTS_PER_OCTAVE = 1200;
// How many keys each letter is above C.
const KEYS_ABOVE_C: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE_NAME = /^([A-G])(#?)(\d)$/;
// Quieter than this (-60 dB) counts as silence, the same level the build script cuts at.
const SILENCE_LEVEL = 0.001;

/** How many samples at the start of a decoded recording are silent in every channel. */
export function silentStart(channels: readonly Float32Array[]): number {
  const length = Math.min(...channels.map((channel) => channel.length));
  for (let index = 0; index < length; index += 1) {
    if (channels.some((channel) => Math.abs(channel[index] ?? 0) > SILENCE_LEVEL)) return index;
  }
  return length;
}

/** The pitch in hertz of a note name like `C4` or `F#5`, as v3's SAMPLECENTERNO writes them, in equal temperament. */
export function noteToHz(note: string): number {
  const [, letter = '', sharp, octave] = NOTE_NAME.exec(note) ?? [];
  const keysAboveC = KEYS_ABOVE_C[letter];
  if (keysAboveC === undefined) throw new Error(`"${note}" is not a note name`);
  const sharpKeys = sharp === '#' ? 1 : 0;
  const key = (Number(octave) + 1) * KEYS_PER_OCTAVE + keysAboveC + sharpKeys;
  return A4_HZ * 2 ** ((key - A4_KEY) / KEYS_PER_OCTAVE);
}

function octavesApart(firstHz: number, secondHz: number): number {
  return Math.abs(Math.log2(firstHz / secondHz));
}

/** The recording nearest to `hz`, so it is shifted as little as possible, and the pitch it was made at. */
export function pickRecording(
  recordings: readonly Recording[],
  hz: number,
): { url: string; recordedHz: number } {
  // A recording tuned up counts as made lower, so every note plays it faster (v3 sampler.js).
  const choices = recordings.map(({ url, note, cents = 0 }) => ({
    url,
    recordedHz: noteToHz(note) / 2 ** (cents / CENTS_PER_OCTAVE),
  }));
  const nearestFirst = choices.toSorted(
    (first, second) => octavesApart(first.recordedHz, hz) - octavesApart(second.recordedHz, hz),
  );
  const nearest = nearestFirst[0];
  if (nearest === undefined) throw new Error('A sample instrument needs at least one recording');
  return nearest;
}
