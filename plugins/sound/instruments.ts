import type { SynthName } from './services';

/** The groups the instrument picker shows on its inner ring. `more` holds other plugins' instruments. */
export type Family = 'keys' | 'bowed' | 'plucked' | 'wind' | 'percussion' | 'electronic' | 'more';

type BuiltInInstrument = { name: string; family: Family; synth: SynthName };

// A pitched instrument's hit, which has no pitch of its own, plays middle C.
export const MIDDLE_C_HZ = 261.63;

// What an instrument that is unknown, or fails to load, plays instead (07 §10.3).
export const FALLBACK_SYNTH: SynthName = 'triangle';

// v3's instrument names, so released names stay the same when samples come. Until the owner agrees
// any sample licences, each one is the closest Tone.js synth (07 §18).
export const BUILT_IN_INSTRUMENTS: readonly BuiltInInstrument[] = [
  { name: 'electronic-synth', family: 'electronic', synth: 'triangle' },
  { name: 'piano', family: 'keys', synth: 'fm' },
  { name: 'harmonium', family: 'keys', synth: 'am' },
  { name: 'celeste', family: 'keys', synth: 'fm' },
  { name: 'violin', family: 'bowed', synth: 'sawtooth' },
  { name: 'viola', family: 'bowed', synth: 'sawtooth' },
  { name: 'cello', family: 'bowed', synth: 'sawtooth' },
  { name: 'double-bass', family: 'bowed', synth: 'sawtooth' },
  { name: 'guitar', family: 'plucked', synth: 'triangle' },
  { name: 'acoustic-guitar', family: 'plucked', synth: 'triangle' },
  { name: 'electric-guitar', family: 'plucked', synth: 'square' },
  { name: 'bass', family: 'plucked', synth: 'square' },
  { name: 'banjo', family: 'plucked', synth: 'fm' },
  { name: 'mandolin', family: 'plucked', synth: 'fm' },
  { name: 'sitar', family: 'plucked', synth: 'fm' },
  { name: 'koto', family: 'plucked', synth: 'fm' },
  { name: 'dulcimer', family: 'plucked', synth: 'fm' },
  // Not a pure sine: small speakers can't play a low pure tone, so it needs overtones to be heard.
  { name: 'flute', family: 'wind', synth: 'triangle' },
  { name: 'clarinet', family: 'wind', synth: 'square' },
  { name: 'saxophone', family: 'wind', synth: 'sawtooth' },
  { name: 'oboe', family: 'wind', synth: 'am' },
  { name: 'bassoon', family: 'wind', synth: 'square' },
  { name: 'trumpet', family: 'wind', synth: 'sawtooth' },
  { name: 'trombone', family: 'wind', synth: 'sawtooth' },
  { name: 'tuba', family: 'wind', synth: 'square' },
  { name: 'xylophone', family: 'percussion', synth: 'fm' },
  { name: 'vibraphone', family: 'percussion', synth: 'am' },
  { name: 'sine', family: 'electronic', synth: 'sine' },
  { name: 'square', family: 'electronic', synth: 'square' },
  { name: 'triangle', family: 'electronic', synth: 'triangle' },
  { name: 'sawtooth', family: 'electronic', synth: 'sawtooth' },
  { name: 'am', family: 'electronic', synth: 'am' },
  { name: 'fm', family: 'electronic', synth: 'fm' },
  { name: 'duo', family: 'electronic', synth: 'duo' },
];

/** The family of an instrument, by full name. Other plugins' instruments are in `more`. */
export function familyOf(instrument: string): Family {
  const builtIn = BUILT_IN_INSTRUMENTS.find((entry) => `sound.${entry.name}` === instrument);
  return builtIn?.family ?? 'more';
}
