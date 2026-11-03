import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';

// Each step plays on the electronic synth, a third of a second apart.
const NOTE_SECONDS = 0.3;
const MILLISECONDS_PER_SECOND = 1000;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'temperament';
const PREVIEW_VOLUME = 50;

/** Plays one hertz at once, as a preview outside any run. */
export function playHertz(api: PluginApi, hz: number): void {
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz,
    length: NOTE_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

/** The ratios Play all goes through: up every step, the octave, then back down. */
export function playAllOrder(ratios: readonly number[], octaveRatio: number): number[] {
  return [...ratios, octaveRatio, ...ratios.toReversed()];
}

/** Plays every step up and down with page timers (a preview, not program time), telling `hear` each step, then -1. Gives back a stop. */
export function playAllSteps(
  api: PluginApi,
  steps: { baseHz: number; ratios: readonly number[]; octaveRatio: number },
  hear: (step: number) => void,
): () => void {
  const order = playAllOrder(steps.ratios, steps.octaveRatio);
  let next = 0;
  const playNext = () => {
    const ratio = order[next];
    if (ratio === undefined) {
      stop();
      return;
    }
    playHertz(api, steps.baseHz * ratio);
    // The octave counts as the step above the last: -1 would say Play all has stopped.
    hear(ratio === steps.octaveRatio ? steps.ratios.length : steps.ratios.indexOf(ratio));
    next += 1;
  };
  const timer = setInterval(playNext, NOTE_SECONDS * MILLISECONDS_PER_SECOND);
  const stop = () => {
    clearInterval(timer);
    hear(-1);
  };
  playNext();
  return stop;
}
