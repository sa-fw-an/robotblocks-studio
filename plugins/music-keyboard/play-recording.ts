import type { PreviewStep } from '../sound/services';
import type { RecordedNote } from './recording';
import type { ToolKey } from './tool-keys';

const SECONDS_PER_MINUTE = 60;
const SIXTEENTHS_PER_BEAT = 4;

/** The recorded notes as preview steps at the tempo: each chord's keys together, for its length. `soundOf` gives a key's sound. */
export function recordingSteps(
  soundOf: (key: ToolKey, seconds: number) => Omit<PreviewStep, 'seconds'>,
  notes: readonly RecordedNote[],
  bpm: number,
): PreviewStep[] {
  const sixteenthSeconds = SECONDS_PER_MINUTE / bpm / SIXTEENTHS_PER_BEAT;
  return notes.map((note) => {
    const seconds = note.sixteenths * sixteenthSeconds;
    const sounds = note.keys.map((key) => soundOf(key, seconds));
    return {
      seconds,
      notes: sounds.flatMap((sound) => sound.notes),
      hits: sounds.flatMap((sound) => sound.hits),
    };
  });
}
