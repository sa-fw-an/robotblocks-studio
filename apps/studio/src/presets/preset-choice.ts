import { readPresetChanges } from '@rbs/kernel';
import type { PresetChanges } from '@rbs/kernel';
import type { PlainValue } from '@rbs/plugin-api';

// Kept with the user's settings in browser storage, one per user of this browser (03 §11.3, 10 §7.1).
export const PRESET_KEY = 'preset';
export const PRESET_CHANGES_KEY = 'presetChanges';

/** The preset this user chose, or undefined before the first choice, and their own changes on top (03 §11.3). */
export type PresetChoice = { presetId: string | undefined; changes: PresetChanges };

/** Reads the preset choice from the user's stored values. */
export function readPresetChoice(values: Readonly<Record<string, PlainValue>>): PresetChoice {
  const presetId = values[PRESET_KEY];
  return {
    presetId: typeof presetId === 'string' ? presetId : undefined,
    changes: readPresetChanges(values[PRESET_CHANGES_KEY]),
  };
}
