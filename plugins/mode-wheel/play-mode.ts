import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { STEPS_PER_OCTAVE } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';

// v3 plays each note for 1/3 s, with 1/8 s between them (modewidget.js _playAll).
const NOTE_SECONDS = 0.333;
const GAP_SECONDS = 0.125;
const MILLISECONDS_PER_SECOND = 1000;
// Middle C in equal temperament with A4 at 440 Hz: a preview only, outside any run.
const MIDDLE_C_HZ = 440 * 2 ** (-9 / STEPS_PER_OCTAVE);
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'mode-wheel';
const PREVIEW_VOLUME = 50;

/** The steps a play goes through: up the mode, the octave, then back down, as v3 does. */
export function playOrder(steps: ModeSteps): number[] {
  const up = steps.flatMap((isIn, step) => (isIn ? [step] : []));
  return [...up, STEPS_PER_OCTAVE, ...up.toReversed()];
}

/** Plays one step above middle C at once. */
export function playStep(api: PluginApi, step: number): void {
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: MIDDLE_C_HZ * 2 ** (step / STEPS_PER_OCTAVE),
    length: NOTE_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

/** Plays the mode up and down with page timers (a preview, not program time), telling `hear` each step, then undefined. Gives back a stop. */
export function playMode(
  api: PluginApi,
  steps: ModeSteps,
  hear: (step: number | undefined) => void,
): () => void {
  const order = playOrder(steps);
  const timers = order.map((step, index) =>
    setTimeout(
      () => {
        playStep(api, step);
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
