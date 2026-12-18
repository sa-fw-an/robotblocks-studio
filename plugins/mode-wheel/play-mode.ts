import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { offsetsOf } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { hertzOfStep } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

// Each note plays for 1/3 s, with 1/8 s between them.
const NOTE_SECONDS = 0.333;
const GAP_SECONDS = 0.125;
const MILLISECONDS_PER_SECOND = 1000;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'mode-wheel';
const PREVIEW_VOLUME = 50;

/** The steps a play goes through: up the mode, the octave, then back down. */
export function playOrder(steps: ModeSteps): number[] {
  const up = offsetsOf(steps);
  return [...up, steps.length, ...up.toReversed()];
}

/** Plays one step above middle C at once, in the wheel's tuning. */
export function playStep(api: PluginApi, mode: WheelMode, step: number): void {
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: hertzOfStep(api, mode, step),
    length: NOTE_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

/** Plays the mode up and down with page timers (a preview, not program time), telling `hear` each step, then undefined. Gives back a stop. */
export function playMode(
  api: PluginApi,
  mode: WheelMode,
  hear: (step: number | undefined) => void,
): () => void {
  const order = playOrder(mode.steps);
  const timers = order.map((step, index) =>
    setTimeout(
      () => {
        playStep(api, mode, step);
        hear(step);
      },
      index * (NOTE_SECONDS + GAP_SECONDS) * MILLISECONDS_PER_SECOND,
    ),
  );
  const end = setTimeout(
    () => {
      hear(undefined);
    },
    order.length * (NOTE_SECONDS + GAP_SECONDS) * MILLISECONDS_PER_SECOND,
  );
  return () => {
    for (const timer of [...timers, end]) clearTimeout(timer);
    hear(undefined);
  };
}
