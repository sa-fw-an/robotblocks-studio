import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { DEFAULT_TEMPO } from './tempo-model';

/** One metronome: its beats a minute, and the note value of a beat as its tempo block saves it, like `1/4`. */
export type Metronome = { bpm: number; beatValue: string | number };

const TEMPO_BLOCKS = ['music.set-tempo', 'music.master-tempo'];
const DEFAULT_BEAT_VALUE = '1/4';

/** One metronome for each tempo block inside the tool block, at its tempo and beat value. */
export function readSetupMetronomes(api: PluginApi, toolBlock: BlockId | undefined): Metronome[] {
  const tools = api.services.get<ToolsService>('tools');
  const metronomes = tools
    .listSetup(api.program.read(), toolBlock)
    .filter((found) => TEMPO_BLOCKS.includes(found.block.name))
    .map((found) => found.block.slots ?? {})
    .flatMap(({ bpm, 'beat-value': beatValue }) => {
      if (typeof bpm !== 'number') return [];
      const isPlain = typeof beatValue === 'string' || typeof beatValue === 'number';
      return [{ bpm, beatValue: isPlain ? beatValue : DEFAULT_BEAT_VALUE }];
    });
  return metronomes.length > 0
    ? metronomes
    : [{ bpm: DEFAULT_TEMPO, beatValue: DEFAULT_BEAT_VALUE }];
}

/** Writes a `set-tempo` block for each metronome, in one edit step, so one undo takes it back. */
export function makeTempoBlocks(
  api: PluginApi,
  metronomes: readonly Metronome[],
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const blocks = metronomes.map(({ bpm, beatValue }) => ({
    name: 'music.set-tempo',
    slots: { bpm, 'beat-value': beatValue },
  }));
  api.program.apply(
    tools.addStackStep(api.program.read(), blocks, 'tempo-tool.steps.makeTempo', toolBlock),
  );
}
