import type { SlotDefinition } from '@rbs/plugin-api';
import { FIRST_PITCH } from './pitch-names';
import {
  DEFAULT_TEMPO,
  DEFAULT_VOLUME,
  HIGHEST_TEMPO,
  INSTRUMENT_SETTING,
  LOWEST_TEMPO,
} from './settings';

const NOTE_VALUE_PICKS = ['1', '1/2', '1/4', '1/8', '1/16', '1/32'];

/** A note value slot with the note wheel. A note length must be more than 0. */
export function noteValueSlot(noteValue: string) {
  return {
    type: 'music.note-value',
    default: noteValue,
    rules: { more: 0 },
    quickPicks: NOTE_VALUE_PICKS,
  } satisfies SlotDefinition;
}

export const PITCH_SLOT = {
  type: 'music.pitch',
  default: FIRST_PITCH,
} satisfies SlotDefinition;

// The two pitches `measure-semitones` and `measure-scalar` measure between.
export const MEASURE_SLOTS = {
  from: PITCH_SLOT,
  to: { type: 'music.pitch', default: { name: 'do', octave: 5 } },
} satisfies Record<string, SlotDefinition>;

// Blocks that measure the pitches inside them, so a pitch belongs there as it does in a note.
export const PITCH_MEASURERS = ['music.measure-semitones-inside', 'music.measure-scalar-inside'];

// Volumes are 0 to 100; the quick picks are ppp to fff, but they are just numbers.
export const VOLUME_SLOT = {
  type: 'number',
  default: DEFAULT_VOLUME,
  rules: { min: 0, max: 100 },
  quickPicks: [10, 20, 30, 40, 50, 60, 80, 100],
  whenBroken: 'fix',
} satisfies SlotDefinition;

// A tempo outside the limits is kept to them when it comes from a plugged block.
export const TEMPO_SLOTS = {
  bpm: {
    type: 'number',
    default: DEFAULT_TEMPO,
    rules: { min: LOWEST_TEMPO, max: HIGHEST_TEMPO },
    quickPicks: [60, 90, 120, 150],
    whenBroken: 'fix',
  },
  'beat-value': noteValueSlot('1/4'),
} satisfies Record<string, SlotDefinition>;

export const INSTRUMENT_SLOT = {
  type: 'sound.instrument',
  default: INSTRUMENT_SETTING.default,
} satisfies SlotDefinition;

// What `define-mode` and `define-chord` call the thing they make, a choice `set-key` and `chord` already list.
export const NEW_NAME_SLOT = {
  type: 'text',
  default: 'custom',
  rules: { notEmpty: true },
} satisfies SlotDefinition;

export const ACTION_SLOT = {
  type: 'name',
  default: 'action',
  options: { kind: 'logic.action' },
} satisfies SlotDefinition;
