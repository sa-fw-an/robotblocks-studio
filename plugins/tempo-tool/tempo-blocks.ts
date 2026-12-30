import type { BlockId, EditStep, PlainValue, PluginApi, ProjectBlock } from '@rbs/plugin-api';
import type { FoundBlock, ToolsService, WrittenBlocks } from '../tools/services';
import { DEFAULT_TEMPO } from './tempo-model';

/** One metronome: its beats a minute, and the note value of a beat as its tempo block saves it, like `1/4`. */
export type Metronome = { bpm: number; beatValue: string | number };

const TEMPO_BLOCKS = ['music.set-tempo', 'music.master-tempo'];
const DEFAULT_BEAT_VALUE = '1/4';

// The tempo typed in a tempo block. None when a Value block in its `bpm` slot works it out.
function readMetronome({ slots = {} }: ProjectBlock): Metronome[] {
  const { bpm = DEFAULT_TEMPO, 'beat-value': beatValue } = slots;
  if (typeof bpm !== 'number') return [];
  const isPlain = typeof beatValue === 'string' || typeof beatValue === 'number';
  return [{ bpm, beatValue: isPlain ? beatValue : DEFAULT_BEAT_VALUE }];
}

/** The tempos typed in these blocks, one metronome each. */
export function readMetronomes(blocks: readonly FoundBlock[]): Metronome[] {
  return blocks
    .filter(({ block }) => TEMPO_BLOCKS.includes(block.name))
    .flatMap(({ block }) => readMetronome(block));
}

/** The program's own tempo blocks, which Make blocks changes: the ones the tool made, or the only tempo block there is. */
export function findTempoBlocks(api: PluginApi, madeIds: PlainValue | undefined): FoundBlock[] {
  const project = api.program.read();
  const tools = api.services.get<ToolsService>('tools');
  return tools.blocksToUpdate(project, madeIds, TEMPO_BLOCKS).flatMap((id) => {
    const block = project.blocks[id];
    return block === undefined ? [] : [{ id, block }];
  });
}

/** The metronomes the tool starts with: one for each tempo block inside the tool block, else for the program's own, else one at `bpm`. */
export function readSetupMetronomes(
  api: PluginApi,
  toolBlock: BlockId | undefined,
  programBlocks: readonly FoundBlock[],
  bpm: number,
): Metronome[] {
  const tools = api.services.get<ToolsService>('tools');
  const inToolBlock = readMetronomes(tools.listSetup(api.program.read(), toolBlock));
  if (inToolBlock.length > 0) return inToolBlock;
  const inProgram = readMetronomes(programBlocks);
  return inProgram.length > 0 ? inProgram : [{ bpm, beatValue: DEFAULT_BEAT_VALUE }];
}

/** Whether each metronome has its own tempo block, with a typed tempo, to change in place. */
export function canChangeInPlace(
  blocks: readonly FoundBlock[],
  metronomes: readonly Metronome[],
): boolean {
  return blocks.length > 0 && readMetronomes(blocks).length === metronomes.length;
}

/** The edit step that types each metronome's tempo in its own block. The block stays the same one, so a running program hears it. */
export function changeTempoStep(
  blocks: readonly FoundBlock[],
  metronomes: readonly Metronome[],
): EditStep {
  const changes = blocks.flatMap(({ id, block }, index) => {
    const metronome = metronomes[index];
    const before = block.slots?.bpm;
    if (metronome === undefined || before === metronome.bpm) return [];
    return [{ kind: 'setSlot', id, slot: 'bpm', before, after: metronome.bpm } as const];
  });
  const focus = blocks.slice(0, 1).map(({ id }) => id);
  return { label: 'tempo-tool.steps.changeTempo', source: 'tool', changes, focus };
}

/** The edit step that writes a `set-tempo` block for each metronome: in the old blocks when each has one, else over them, else as a new stack. */
export function writeTempoStep(
  api: PluginApi,
  metronomes: readonly Metronome[],
  old: readonly FoundBlock[],
  toolBlock: BlockId | undefined,
): WrittenBlocks {
  const made = old.map(({ id }) => id);
  if (canChangeInPlace(old, metronomes)) return { step: changeTempoStep(old, metronomes), made };
  const blocks = metronomes.map(({ bpm, beatValue }) => ({
    name: 'music.set-tempo',
    slots: { bpm, 'beat-value': beatValue },
  }));
  const label = 'tempo-tool.steps.makeTempo';
  const tools = api.services.get<ToolsService>('tools');
  return tools.writeAgainStep(api.program.read(), { blocks, made, label, toolBlock });
}
