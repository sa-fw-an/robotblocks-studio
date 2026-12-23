import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';

// Each step plays on the electronic synth, a third of a second apart.
const NOTE_SECONDS = 0.3;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'temperament';
const PREVIEW_VOLUME = 50;

function stepNote(hz: number) {
  return {
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz,
    length: NOTE_SECONDS,
    volume: PREVIEW_VOLUME,
  };
}

/** Plays one hertz at once, as a preview outside any run. */
export function playHertz(api: PluginApi, hz: number): void {
  api.services.get<SoundService>('sound').playNow(stepNote(hz));
}

/** The ratios Play all goes through: up every step, the octave, then back down. */
export function playAllOrder(ratios: readonly number[], octaveRatio: number): number[] {
  return [...ratios, octaveRatio, ...ratios.toReversed()];
}

/** Plays every step up and down, booked on the sound clock, telling `hear` each step, then undefined. Gives back a stop. */
export function playAllSteps(
  api: PluginApi,
  steps: { baseHz: number; ratios: readonly number[]; octaveRatio: number },
  hear: (step: number | undefined) => void,
): () => void {
  const order = playAllOrder(steps.ratios, steps.octaveRatio);
  const previews = order.map((ratio) => ({
    seconds: NOTE_SECONDS,
    notes: [stepNote(steps.baseHz * ratio)],
    hits: [],
  }));
  // The octave, halfway, counts as the step above the last.
  const octavePlace = steps.ratios.length;
  return api.services.get<SoundService>('sound').playPreview(previews, (place) => {
    hear(place === undefined ? undefined : octavePlace - Math.abs(octavePlace - place));
  });
}
