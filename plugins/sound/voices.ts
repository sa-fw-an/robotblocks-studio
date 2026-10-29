import { RELEASE_SECONDS } from './sound-output';
import type { VoiceSound } from './sound-output';

// One limit for the whole app, so many threads can't make the audio crackle (07 §12.1).
export const VOICE_LIMIT = 32;
// Run times turned into clock times are rounded, so a note booked right after another can start
// a hair before the last one ends. Closer than this counts as the same time.
const SAME_TIME_SECONDS = 0.001;

/** One sound the output is playing or will play. Times are clock times. */
export type Voice = {
  id: number;
  channel: string;
  instrument: string;
  start: number;
  // When the sound's length ends and its fade-out begins.
  end: number;
};

function fadedOutBy(voice: Voice): number {
  return voice.end + RELEASE_SECONDS;
}

function oldestFirst(voices: Voice[]): Voice[] {
  return voices.toSorted((first, second) => first.start - second.start);
}

// Bookings can be ahead in time (a tie books ahead), so count every voice in the span, not just started ones.
/** The voices that sound at some time from clock time `start` until `end` and its fade-out. */
export function soundingDuring(voices: Voice[], start: number, end: number): Voice[] {
  return voices.filter((voice) => voice.start < end + RELEASE_SECONDS && fadedOutBy(voice) > start);
}

/** The voices of this instrument that sound at clock time `at`. A voice that starts later isn't one. */
export function voicesOfAt(voices: Voice[], instrument: string, at: number): Voice[] {
  return soundingDuring(voices, at, at).filter(
    (voice) => voice.instrument === instrument && voice.start <= at,
  );
}

/** Forgets voices that have faded out by clock time `now`. */
export function forgetFinished(voices: Voice[], now: number): Voice[] {
  return voices.filter((voice) => fadedOutBy(voice) > now);
}

/** Which voice a new sound steals, in the order of 07 §12.1: fading, then same channel, then oldest. */
export function pickVoiceToSteal(
  sounding: Voice[],
  channel: string,
  at: number,
): Voice | undefined {
  const fading = sounding.filter((voice) => voice.end <= at);
  const oldestFading = fading.toSorted((first, second) => first.end - second.end)[0];
  if (oldestFading !== undefined) return oldestFading;
  const byAge = oldestFirst(sounding);
  return byAge.find((voice) => voice.channel === channel) ?? byAge[0];
}

// v3 plays each synth but the electronic one as one voice, so a thread's next note cuts the last
// one's fade-out. Overlapping, AM, FM and duo notes were 2 dB louder than v3 (measured).
export function isSingleVoice(sound: VoiceSound): boolean {
  if (sound.kind === 'designed-synth') return true;
  return sound.kind === 'synth' && sound.synth !== 'electronic';
}

/** The voices of this instrument on this channel that are fading out at clock time `at`. */
export function fadingOnChannel(
  voices: Voice[],
  channel: string,
  instrument: string,
  at: number,
): Voice[] {
  return voicesOfAt(voices, instrument, at).filter(
    (voice) => voice.channel === channel && voice.end <= at + SAME_TIME_SECONDS,
  );
}
