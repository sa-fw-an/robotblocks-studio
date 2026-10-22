import type { SlotDefinition } from '@rbs/plugin-api';
import { FIRST_PITCH } from './pitch-names';

const NOTE_VALUE_PICKS = ['1', '1/2', '1/4', '1/8', '1/16', '1/32'];

/** A note value slot with the note wheel. A note length must be more than 0 (11 §9). */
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

// Volumes are 0 to 100; the quick picks stand for ppp to fff, but they are just numbers (11 §5.5).
export const VOLUME_SLOT = {
  type: 'number',
  default: 50,
  rules: { min: 0, max: 100 },
  quickPicks: [5, 15, 25, 40, 50, 65, 80, 100],
  whenBroken: 'fix',
} satisfies SlotDefinition;

// A tempo outside 1 to 1000 is kept to those limits when it comes from a plugged block (07 §7).
export const TEMPO_SLOTS = {
  bpm: {
    type: 'number',
    default: 90,
    rules: { min: 1, max: 1000 },
    quickPicks: [60, 90, 120, 150],
    whenBroken: 'fix',
  },
  'beat-value': noteValueSlot('1/4'),
} satisfies Record<string, SlotDefinition>;

export const ACTION_SLOT = {
  type: 'name',
  default: 'action',
  options: { kind: 'logic.action' },
} satisfies SlotDefinition;
