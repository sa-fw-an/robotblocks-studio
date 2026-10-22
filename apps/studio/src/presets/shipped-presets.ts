import { readPresetFile } from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';

// Preset files are small data, so all are read up front, like the plugins' labels (03 §10.1).
const presetFiles = import.meta.glob<string>('../../../../presets/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});

// The order the preset cards show in (09 §5.1).
const SHIPPED_ORDER = ['starter', 'music', 'art'];

function byShippedOrder(first: Preset, second: Preset): number {
  return SHIPPED_ORDER.indexOf(first.id) - SHIPPED_ORDER.indexOf(second.id);
}

/** The presets that ship with the app: Starter, Music and Art (03 §10). */
export const SHIPPED_PRESETS: readonly Preset[] = Object.values(presetFiles)
  .map((fileText) => readPresetFile(fileText))
  .toSorted(byShippedOrder);
