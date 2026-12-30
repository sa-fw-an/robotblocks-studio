import { isList, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Metronome } from './tempo-blocks';

/** What the project keeps of the tool: its metronomes, the tempos the blocks gave, the ids of the blocks it made, and whether it is linked to them. */
export type TempoWork = {
  metronomes: readonly Metronome[];
  setup: readonly Metronome[];
  made: PlainValue | undefined;
  isLinked: boolean;
};

function listToSave(metronomes: readonly Metronome[]): PlainValue {
  return metronomes.map(({ bpm, beatValue }) => ({ bpm, beatValue }));
}

/** The tool's work as the project keeps it. */
export function workToSave({ metronomes, setup, made, isLinked }: TempoWork): PlainValue {
  return {
    metronomes: listToSave(metronomes),
    setup: listToSave(setup),
    made: made ?? [],
    isLinked,
  };
}

/** The ids of the blocks the tool made, as kept: the `tools` service checks them. */
export function madeBlocksOf(kept: PlainValue | undefined): PlainValue | undefined {
  return isPlainObject(kept) ? kept.made : undefined;
}

/** Whether the live link was on. */
export function wasLinked(kept: PlainValue | undefined): boolean {
  return isPlainObject(kept) && kept.isLinked === true;
}

// Kept work comes from a project file, so each part is checked before it is used.
function readMetronome(kept: PlainValue): Metronome | undefined {
  if (!isPlainObject(kept) || typeof kept.bpm !== 'number') return undefined;
  const { bpm, beatValue } = kept;
  const isValue = typeof beatValue === 'string' || typeof beatValue === 'number';
  return isValue ? { bpm, beatValue } : undefined;
}

/** The kept metronomes, while the tempo blocks they started from are as they were then; else undefined. */
export function restoreMetronomes(
  kept: PlainValue | undefined,
  setup: readonly Metronome[],
): readonly Metronome[] | undefined {
  if (!isPlainObject(kept) || !isList(kept.metronomes) || !isList(kept.setup)) return undefined;
  const setupThen = kept.setup.map(readMetronome);
  if (JSON.stringify(setupThen) !== JSON.stringify(setup)) return undefined;
  const metronomes = kept.metronomes.map(readMetronome);
  return metronomes.every((metronome) => metronome !== undefined) ? metronomes : undefined;
}
