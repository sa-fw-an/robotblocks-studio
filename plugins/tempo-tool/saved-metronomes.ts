import { isList, isPlainObject, matchKept } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import type { Metronome } from './tempo-blocks';

/** What the project keeps of the tool: its metronomes, the tempos the blocks gave, the ids of the blocks it made, whether it is linked to them, and the tempos the program's own blocks held. */
export type TempoWork = {
  metronomes: readonly Metronome[];
  setup: readonly Metronome[];
  made: PlainValue | undefined;
  isLinked: boolean;
  inProgram: readonly Metronome[];
};

function listToSave(metronomes: readonly Metronome[]): PlainValue {
  return metronomes.map(({ bpm, beatValue }) => ({ bpm, beatValue }));
}

/** The tool's work as the project keeps it. */
export function workToSave(work: TempoWork): PlainValue {
  const { metronomes, setup, made, isLinked, inProgram } = work;
  const kept = {
    metronomes: listToSave(metronomes),
    setup: listToSave(setup),
    made: made ?? [],
    isLinked,
  };
  return inProgram.length === 0 ? kept : { ...kept, inProgram: listToSave(inProgram) };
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

function readList(kept: PlainValue | undefined): Metronome[] | undefined {
  if (!isList(kept)) return undefined;
  const metronomes = kept.map(readMetronome);
  return metronomes.every((metronome) => metronome !== undefined) ? metronomes : undefined;
}

/** The tempos the program's own blocks held when the work was kept; undefined when there were none. */
export function keptInProgram(kept: PlainValue | undefined): Metronome[] | undefined {
  return isPlainObject(kept) ? readList(kept.inProgram) : undefined;
}

/** The kept metronome for each tempo block still as it was then; `start` gives those of the others. */
export function restoreMetronomes(
  kept: PlainValue | undefined,
  setup: readonly Metronome[],
  start: readonly Metronome[],
): readonly Metronome[] {
  if (!isPlainObject(kept)) return start;
  const setupThen = readList(kept.setup) ?? [];
  const metronomes = readList(kept.metronomes) ?? [];
  const keyOf = (metronome: Metronome) => JSON.stringify(metronome);
  const matches = matchKept(setupThen.map(keyOf), setup.map(keyOf));
  return start.map((metronome, index) => metronomes[matches[index] ?? -1] ?? metronome);
}
