import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { offsetsOf } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { hertzOfStep } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

// Each note plays for 1/3 s, with 1/8 s between them.
const NOTE_SECONDS = 0.333;
const GAP_SECONDS = 0.125;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'mode-wheel';
const PREVIEW_VOLUME = 50;

/** The steps a play goes through: up the mode, the octave, then back down. */
export function playOrder(steps: ModeSteps): number[] {
  const up = offsetsOf(steps);
  return [...up, steps.length, ...up.toReversed()];
}

function stepNote(api: PluginApi, mode: WheelMode, step: number) {
  return {
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: hertzOfStep(api, mode, step),
    length: NOTE_SECONDS,
    volume: PREVIEW_VOLUME,
  };
}

/** Plays one step above middle C at once, in the wheel's tuning. */
export function playStep(api: PluginApi, mode: WheelMode, step: number): void {
  api.services.get<SoundService>('sound').playNow(stepNote(api, mode, step));
}

/** Plays the mode up and down, booked on the sound clock, telling `hear` each step, then undefined. Gives back a stop. */
export function playMode(
  api: PluginApi,
  mode: WheelMode,
  hear: (step: number | undefined) => void,
): () => void {
  const order = playOrder(mode.steps);
  const previews = order.map((step) => ({
    seconds: NOTE_SECONDS + GAP_SECONDS,
    notes: [stepNote(api, mode, step)],
    hits: [],
  }));
  return api.services.get<SoundService>('sound').playPreview(previews, (place) => {
    hear(place === undefined ? undefined : order[place]);
  });
}
