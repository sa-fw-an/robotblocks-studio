import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';

const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_SECOND = 1000;
const SIXTEENTHS_PER_BEAT = 4;

/** Plays the recorded notes in order at the tempo with `playKey`, on page timers (a preview, not program time). Gives back a stop. */
export function playRecording(
  playKey: (key: ToolKey, seconds: number) => void,
  notes: readonly RecordedNote[],
  bpm: number,
  done: () => void,
): () => void {
  const sixteenthMilliseconds = MILLISECONDS_PER_MINUTE / bpm / SIXTEENTHS_PER_BEAT;
  let startsAt = 0;
  const timers: ReturnType<typeof setTimeout>[] = [];
  for (const note of notes) {
    const milliseconds = note.sixteenths * sixteenthMilliseconds;
    const playChord = () => {
      for (const key of note.keys) playKey(key, milliseconds / MILLISECONDS_PER_SECOND);
    };
    timers.push(setTimeout(playChord, startsAt));
    startsAt += milliseconds;
  }
  timers.push(setTimeout(done, startsAt));
  return () => {
    for (const timer of timers) clearTimeout(timer);
    done();
  };
}
