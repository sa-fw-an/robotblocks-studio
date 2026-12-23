import { keySignature } from './key-signature';
import type { PartState } from './part-events';
import type { PlayedThread } from './played-notes';
import type { ScorePitch } from './services';
import { centsOffKey, spellPitch } from './spell-pitch';

/** A pitch that sounded between two keys: its hertz, the key it is written at, and how many cents it sounds above it (below when less than 0). */
type RoundedPitch = { hz: number; written: ScorePitch; cents: number };

// Closer than half a cent is in tune: equal temperament's own hertz are never quite exact.
const IN_TUNE_CENTS = 0.5;
const SIGNS: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };

// A thread's pitches, each with whether the key it was played in has flats.
function pitchesInKeys({ thread, start }: { thread: PlayedThread; start: PartState }) {
  let { key } = start;
  return thread.notes.flatMap((note) => {
    const newKey = note.change?.key;
    if (newKey !== undefined) key = keySignature(newKey.tonic, newKey.mode);
    const isFlat = key.fifths < 0;
    return note.pitches.map((pitch) => ({ pitch, isFlat }));
  });
}

// Each pitch once, by its hertz, spelled as its thread's part spells it.
function roundedPitchesOf(
  threads: readonly { thread: PlayedThread; start: PartState }[],
  a4: number,
): RoundedPitch[] {
  const rounded = new Map<number, RoundedPitch>();
  for (const { pitch, isFlat } of threads.flatMap(pitchesInKeys)) {
    if (pitch.hz === undefined || rounded.has(pitch.hz)) continue;
    const cents = centsOffKey(pitch.hz, a4);
    const written = spellPitch(pitch, { a4, isFlat });
    if (Math.abs(cents) < IN_TUNE_CENTS || written === undefined) continue;
    rounded.set(pitch.hz, { hz: pitch.hz, written, cents });
  }
  return [...rounded.values()];
}

function pitchName(pitch: ScorePitch): string {
  return pitch.step + (SIGNS[pitch.alter] ?? '') + String(pitch.octave);
}

/** One line for each pitch the threads played between two keys, in the words `line` gives, like `{hz} Hz is written as {pitch}, {cents} cents away.` */
export function roundedLines(
  threads: readonly { thread: PlayedThread; start: PartState }[],
  a4: number,
  line: string,
): string[] {
  return roundedPitchesOf(threads, a4).map((pitch) =>
    line
      .replace('{hz}', String(Math.round(pitch.hz * 100) / 100))
      .replace('{pitch}', pitchName(pitch.written))
      .replace('{cents}', (pitch.cents > 0 ? '+' : '') + pitch.cents.toFixed(1)),
  );
}
