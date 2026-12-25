import type { VoiceMoment } from '../../sound/services';

/** One moment of the voice: its level, and its pitch in semitones above C0 with a decimal part. No pitch in silence, a breath or a noise. */
export type VoiceFrame = { at: number; level: number; semitone: number | undefined };

const C0_HERTZ = 440 * 2 ** (-57 / 12);
// A level below this is an empty room, however quiet the rest is.
const QUIETEST_LEVEL = 0.002;
// Someone else's voice or a fan in the room is quieter than this share of the voice near the microphone.
const QUIET_SHARE = 0.12;
// The voice's loud level: louder than this share of its moments.
const LOUD_PLACE = 0.8;

function semitoneOf(hertz: number): number {
  return 12 * Math.log2(hertz / C0_HERTZ);
}

function loudLevel(moments: readonly VoiceMoment[]): number {
  const levels = moments.filter(({ hz }) => hz > 0).map(({ level }) => level);
  levels.sort((left, right) => left - right);
  return levels[Math.floor(levels.length * LOUD_PLACE)] ?? 0;
}

/** The moments as frames: only those loud enough to be the person humming keep their pitch. */
export function readFrames(moments: readonly VoiceMoment[]): VoiceFrame[] {
  const quiet = Math.max(QUIETEST_LEVEL, loudLevel(moments) * QUIET_SHARE);
  return moments.map(({ at, level, hz }) => ({
    at,
    level,
    semitone: hz > 0 && level >= quiet ? semitoneOf(hz) : undefined,
  }));
}

/** Whether the microphone heard nothing at all, as when it is muted or far away. */
export function isSilent(moments: readonly VoiceMoment[]): boolean {
  return moments.every(({ level }) => level < QUIETEST_LEVEL);
}
