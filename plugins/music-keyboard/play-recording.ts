import type { PluginApi } from '@rbs/plugin-api';
import type { RecordedNote } from './recording';
import { playKey } from './use-recorder';

const MILLISECONDS_PER_MINUTE = 60_000;
const SIXTEENTHS_PER_BEAT = 4;

/** Plays the recorded notes in order at the tempo, on page timers (a preview, not program time). Gives back a stop. */
export function playRecording(
  api: PluginApi,
  notes: readonly RecordedNote[],
  bpm: number,
  done: () => void,
): () => void {
  const sixteenthMilliseconds = MILLISECONDS_PER_MINUTE / bpm / SIXTEENTHS_PER_BEAT;
  let startsAt = 0;
  const timers: ReturnType<typeof setTimeout>[] = [];
  for (const note of notes) {
    const playChord = () => {
      for (const semitone of note.semitones) playKey(api, semitone);
    };
    timers.push(setTimeout(playChord, startsAt));
    startsAt += note.sixteenths * sixteenthMilliseconds;
  }
  timers.push(setTimeout(done, startsAt));
  return () => {
    for (const timer of timers) clearTimeout(timer);
    done();
  };
}
