import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { DEFAULT_TEMPO } from './tempo-model';

const TEMPO_BLOCKS = ['music.set-tempo', 'music.master-tempo'];

/** One tempo for each tempo block inside the tool block, as v3 shows one metronome for each (04 §11.4). */
export function readSetupTempos(api: PluginApi, toolBlock: BlockId | undefined): number[] {
  const tools = api.services.get<ToolsService>('tools');
  const tempos = tools
    .listSetup(api.program.read(), toolBlock)
    .filter((found) => TEMPO_BLOCKS.includes(found.block.name))
    .map((found) => found.block.slots?.bpm)
    .filter((bpm) => typeof bpm === 'number');
  return tempos.length > 0 ? tempos : [DEFAULT_TEMPO];
}

/** Writes a `set-tempo` block for each metronome, beat value 1/4, in one edit step, so one undo takes it back (05 §4.3). */
export function makeTempoBlocks(api: PluginApi, tempos: readonly number[]): void {
  const tools = api.services.get<ToolsService>('tools');
  const blocks = tempos.map((bpm) => ({
    name: 'music.set-tempo',
    slots: { bpm, 'beat-value': '1/4' },
  }));
  api.program.apply(tools.addStackStep(api.program.read(), blocks, 'tempo-tool.steps.makeTempo'));
}
