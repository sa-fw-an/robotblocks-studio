import type { TimeApi } from '@rbs/plugin-api';
import type { NoteBooking, SoundService } from './services';
import type { SoundOutput } from './sound-output';

// One limit for the whole app, so many threads can't make the audio crackle (07 §12.1).
export const VOICE_LIMIT = 32;

type Voice = {
  id: number;
  channel: string;
  start: number;
  end: number;
};

function pickVoiceToSteal(soundingVoices: Voice[], channel: string): Voice | undefined {
  const oldestFirst = soundingVoices.toSorted((first, second) => first.start - second.start);
  return oldestFirst.find((voice) => voice.channel === channel) ?? oldestFirst[0];
}

// The Step 1 sound check: only `play` (as a plain tone) and `silence` are built so far (07 §9.4).
export type SoundCheckService = Pick<SoundService, 'play' | 'silence'>;

export function makeSoundService(time: TimeApi, output: SoundOutput): SoundCheckService {
  let voices: Voice[] = [];

  function play(booking: NoteBooking): void {
    // A booking that is already late plays now, never in the past (07 §4.3).
    const start = Math.max(time.toClockTime(booking.at), time.now());
    voices = voices.filter((voice) => voice.end > time.now());

    const soundingVoices = voices.filter((voice) => voice.start <= start && voice.end > start);
    if (soundingVoices.length >= VOICE_LIMIT) {
      const stolenVoice = pickVoiceToSteal(soundingVoices, booking.channel);
      if (stolenVoice !== undefined) {
        output.stopVoice(stolenVoice.id, start);
        voices = voices.filter((voice) => voice !== stolenVoice);
      }
    }

    const id = output.startVoice(booking.hz, start, booking.length);
    voices.push({ id, channel: booking.channel, start, end: start + booking.length });
  }

  function silence(): void {
    voices = [];
    output.silence();
  }

  return { play, silence };
}
