import type { FilterKind, Wave } from '../sound/services';

/** The oscillator block's waves, as v3's OSCTYPES. */
export const WAVES = ['sine', 'square', 'triangle', 'sawtooth'] as const satisfies readonly Wave[];

/** The filter block's kinds, as v3's FILTERTYPES. */
export const FILTER_KINDS = [
  'highpass',
  'lowpass',
  'bandpass',
  'highshelf',
  'lowshelf',
  'notch',
  'allpass',
  'peaking',
] as const satisfies readonly FilterKind[];

/** The filter block's rolloffs in decibels per octave: the only ones Tone's filter has. */
export const ROLLOFFS = [-12, -24, -48, -96] as const;

/** The blocks that choose which synth a timbre is. When a timbre holds more than one, the last one counts. */
export const SYNTH_BLOCKS = [
  'timbre.oscillator',
  'timbre.am-synth',
  'timbre.fm-synth',
  'timbre.duo-synth',
] as const;
