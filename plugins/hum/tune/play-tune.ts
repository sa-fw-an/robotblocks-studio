import type { PreviewStep } from '../../sound/services';
import { sixteenthSeconds } from './snap-lengths';
import type { TuneNote } from './snap-lengths';

const CHANNEL = 'hum';
// The instrument the made blocks play on when nothing sets another.
const INSTRUMENT = 'sound.electronic-synth';
const VOLUME = 60;

/** A note's sound for this many seconds. */
export function noteSound(hz: number, seconds: number): PreviewStep['notes'][number] {
  return { channel: CHANNEL, instrument: INSTRUMENT, hz, length: seconds, volume: VOLUME };
}

/** The tune as preview steps at the tempo, one for each note or rest. */
export function tuneSteps(
  notes: readonly TuneNote[],
  bpm: number,
  hertzOf: (semitones: number) => number,
): PreviewStep[] {
  return notes.map(({ semitone, sixteenths }) => {
    const seconds = sixteenths * sixteenthSeconds(bpm);
    const sounds = semitone === undefined ? [] : [noteSound(hertzOf(semitone), seconds)];
    return { seconds, notes: sounds, hits: [] };
  });
}
