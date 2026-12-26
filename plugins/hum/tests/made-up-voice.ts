import type { VoiceMoment } from '../../sound/services';

const MOMENT_SECONDS = 0.02;
const LOUD = 0.12;
const ROOM = 0.001;

/** One note a made-up voice sings: its key in semitones above C0 (C4 is 48), its length, and the gap after it. */
export type SungKey = { key: number; seconds?: number; gap?: number };

/** How the voice sings: what each moment's pitch and level become, by the time in the note and the time in the tune. */
export type Singing = {
  // Semitones to add, like a wobble or a voice that is flat all the way.
  bend?: (inNote: number, inTune: number) => number;
  // The part of the full level, from 0 to 1.
  loudness?: (inNote: number) => number;
};

/** The hertz of a key in semitones above C0. */
export function hertz(key: number): number {
  return 440 * 2 ** ((key - 57) / 12);
}

/** Moments with no voice in them. */
export function quiet(seconds: number, at = 0): VoiceMoment[] {
  const count = Math.round(seconds / MOMENT_SECONDS);
  return Array.from({ length: count }, (_unused, index) => {
    return { at: at + index * MOMENT_SECONDS, level: ROOM, hz: 0 };
  });
}

/** What the microphone hears of these notes, after 0.4 seconds of silence. Notes last 0.6 seconds with a gap of 0.06, unless they say otherwise. */
export function sing(notes: readonly SungKey[], singing: Singing = {}): VoiceMoment[] {
  const { bend = () => 0, loudness = () => 1 } = singing;
  const moments = quiet(0.4);
  const now = () => moments.length * MOMENT_SECONDS;
  for (const { key, seconds = 0.6, gap = 0.06 } of notes) {
    for (let inNote = 0; inNote < seconds - 0.001; inNote += MOMENT_SECONDS) {
      const at = now();
      moments.push({ at, level: LOUD * loudness(inNote), hz: hertz(key + bend(inNote, at)) });
    }
    moments.push(...quiet(gap, now()));
  }
  return moments;
}

/** The first line of a well-known tune: do do sol sol la la sol. */
export const TUNE = [48, 48, 55, 55, 57, 57, 55];

/** The tune as plain notes. */
export const TUNE_NOTES: SungKey[] = TUNE.map((key) => ({ key }));
