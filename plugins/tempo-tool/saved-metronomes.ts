import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Metronome } from './tempo-blocks';

function listToSave(metronomes: readonly Metronome[]): PlainValue {
  return metronomes.map(({ bpm, beatValue }) => ({ bpm, beatValue }));
}

/** The metronomes as the project keeps them, with the tempos the tool block's own blocks gave. */
export function metronomesToSave(
  metronomes: readonly Metronome[],
  setup: readonly Metronome[],
): PlainValue {
  return { metronomes: listToSave(metronomes), setup: listToSave(setup) };
}

// Kept work comes from a project file, so each part is checked before it is used.
function readMetronome(kept: PlainValue): Metronome | undefined {
  if (!isPlainObject(kept) || typeof kept.bpm !== 'number') return undefined;
  const { bpm, beatValue } = kept;
  const isValue = typeof beatValue === 'string' || typeof beatValue === 'number';
  return isValue ? { bpm, beatValue } : undefined;
}

/** The kept metronomes, while the tool block's tempo blocks are as they were then; else the setup. */
export function restoreMetronomes(
  kept: PlainValue | undefined,
  setup: readonly Metronome[],
): readonly Metronome[] {
  if (!isPlainObject(kept) || !isList(kept.metronomes) || !isList(kept.setup)) return setup;
  const setupThen = kept.setup.map(readMetronome);
  if (JSON.stringify(setupThen) !== JSON.stringify(setup)) return setup;
  const metronomes = kept.metronomes.map(readMetronome);
  return metronomes.every((metronome) => metronome !== undefined) ? metronomes : setup;
}
