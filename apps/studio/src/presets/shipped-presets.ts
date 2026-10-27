import { readPresetFile } from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';

// Preset files are small data, so all are read up front, like the plugins' labels (03 §10.1).
const presetFiles = import.meta.glob<string>('../../../../presets/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});

// The order the preset cards show in (09 §5.1).
const SHIPPED_ORDER = ['starter', 'music', 'art', 'studio'];

/** The preset a new user gets when the welcome is skipped (09 §11.4). */
export const DEFAULT_PRESET_ID = 'music';

function byShippedOrder(first: Preset, second: Preset): number {
  return SHIPPED_ORDER.indexOf(first.id) - SHIPPED_ORDER.indexOf(second.id);
}

/** The presets that ship with the app: Starter, Music, Art and Studio (03 §10). */
export const SHIPPED_PRESETS: readonly Preset[] = Object.values(presetFiles)
  .map((fileText) => readPresetFile(fileText))
  .toSorted(byShippedOrder);

/** The preset with this id, shipped or opened from a file, or the default one if no preset has it (03 §10.2). */
export function findPreset(id: string, customPresets: readonly Preset[]): Preset {
  // Shipped first, so a stored preset can never stand in for a shipped one.
  const all = [...SHIPPED_PRESETS, ...customPresets];
  const preset = all.find((candidate) => candidate.id === id);
  const fallback = SHIPPED_PRESETS.find((candidate) => candidate.id === DEFAULT_PRESET_ID);
  if (preset !== undefined) return preset;
  if (fallback === undefined) throw new Error(`The ${DEFAULT_PRESET_ID} preset did not ship`);
  return fallback;
}

/** An opened preset, renamed to `custom-…` if its id is a shipped preset's, so it never shadows one. */
export function withoutShippedId(preset: Preset): Preset {
  const isShippedId = SHIPPED_PRESETS.some((shipped) => shipped.id === preset.id);
  return isShippedId ? { ...preset, id: `custom-${preset.id}` } : preset;
}
