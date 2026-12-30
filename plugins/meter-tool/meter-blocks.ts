import { listChain, nameKey } from '@rbs/plugin-api';
import type { BlockId, PlainValue, PluginApi, Project, ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock, ToolsService, WrittenBlocks } from '../tools/services';
import { beatValueSlot, isSameMeter, readSetMeter } from './meter-model';
import type { ToolMeter } from './meter-model';

const SET_METER = 'music.set-meter';
const ON_STRONG_BEAT = 'music.on-strong-beat';

type MeterBlock = { name: string; slots: Record<string, ProjectSlotValue> };

const isSetMeter = (found: FoundBlock) => found.block.name === SET_METER;
const isOnStrongBeat = (found: FoundBlock) => found.block.name === ON_STRONG_BEAT;

// The beats of the `on-strong-beat` blocks in the setup that fall in the bar, like 1 and 3 for 5/8 as 2+3.
function readStrongBeats(setup: readonly FoundBlock[], beats: number): number[] {
  const strongBeats = new Set<number>();
  for (const { block } of setup) {
    const beat = block.slots?.beat;
    if (block.name !== ON_STRONG_BEAT || typeof beat !== 'number') continue;
    if (Number.isInteger(beat) && beat >= 1 && beat <= beats) strongBeats.add(beat);
  }
  return [...strongBeats].toSorted((left, right) => left - right);
}

/** The program's own meter blocks, which Make blocks changes: the ones the tool made, or its only `set-meter`, with the `on-strong-beat` blocks right under it. */
export function findMeterBlocks(api: PluginApi, madeIds: PlainValue | undefined): FoundBlock[] {
  const project = api.program.read();
  const tools = api.services.get<ToolsService>('tools');
  const [first] = tools.blocksToUpdate(project, madeIds, [SET_METER]);
  const chain = listChain(project, first).flatMap((id) => {
    const block = project.blocks[id];
    return block === undefined ? [] : [{ id, block }];
  });
  const end = chain.findIndex(({ block }, index) => index > 0 && block.name !== ON_STRONG_BEAT);
  return end === -1 ? chain : chain.slice(0, end);
}

/** The meter these blocks hold, `meterWithout` when there is no `set-meter`. Its strong beats are those of the `on-strong-beat` blocks, else the meter's own. */
export function readBlocksMeter(blocks: readonly FoundBlock[], meterWithout: ToolMeter): ToolMeter {
  const setMeter = blocks.find(isSetMeter);
  const meter = setMeter === undefined ? meterWithout : readSetMeter(setMeter.block.slots);
  const strongBeats = readStrongBeats(blocks, meter.beats);
  return strongBeats.length === 0 ? meter : { ...meter, strongBeats };
}

/** The tool's meter after the program's own blocks changed: the one they hold. Blocks with no `on-strong-beat` say nothing of the strong beats, so those stay while the beats do. */
export function followBlocks(meter: ToolMeter, blocks: readonly FoundBlock[]): ToolMeter {
  const held = readBlocksMeter(blocks, meter);
  const strongBeats = blocks.some(isOnStrongBeat) ? held.strongBeats : meter.strongBeats;
  return isSameMeter({ ...held, strongBeats }, meter) ? meter : held;
}

/** The meter the tool starts with: the first `set-meter` inside the tool block, else the program's own meter blocks, else `meterWithout`. */
export function readSetupMeter(
  api: PluginApi,
  toolBlock: BlockId | undefined,
  programBlocks: readonly FoundBlock[],
  meterWithout: ToolMeter,
): ToolMeter {
  const tools = api.services.get<ToolsService>('tools');
  const inToolBlock = tools.listSetup(api.program.read(), toolBlock);
  const setup = inToolBlock.some(isSetMeter) ? inToolBlock : [...programBlocks, ...inToolBlock];
  return readBlocksMeter(setup, meterWithout);
}

function hasAction(project: Project, name: ProjectSlotValue | undefined): boolean {
  if (typeof name !== 'string') return false;
  return Object.values(project.blocks).some((block) => {
    const held = block.slots?.name;
    return (
      block.name === 'logic.action' && typeof held === 'string' && nameKey(held) === nameKey(name)
    );
  });
}

// The `on-strong-beat` blocks that give the strong beats their actions: the program's own, else those in the tool block whose action the project has.
function findBeatActions(
  api: PluginApi,
  toolBlock: BlockId | undefined,
  programBlocks: readonly FoundBlock[],
): FoundBlock[] {
  const own = programBlocks.filter(isOnStrongBeat);
  if (own.length > 0) return own;
  const project = api.program.read();
  return api.services
    .get<ToolsService>('tools')
    .listSetup(project, toolBlock)
    .filter((found) => isOnStrongBeat(found) && hasAction(project, found.block.slots?.action));
}

// A strong beat runs the action its old block ran, a new one the action of the first old block.
function actionOf(beat: number, old: readonly FoundBlock[]): ProjectSlotValue | undefined {
  const same = old.find(({ block }) => block.slots?.beat === beat) ?? old[0];
  return same?.block.slots?.action;
}

/** `set-meter`, then an `on-strong-beat` for each strong beat, running the action it ran in `beatActions`. With no action to run, only `set-meter`. */
export function meterBlocks(meter: ToolMeter, beatActions: readonly FoundBlock[]): MeterBlock[] {
  const setMeter = {
    name: SET_METER,
    slots: { beats: meter.beats, value: beatValueSlot(meter.beatValue) },
  };
  const strongBeats = meter.strongBeats.flatMap((beat) => {
    const action = actionOf(beat, beatActions);
    return action === undefined ? [] : [{ name: ON_STRONG_BEAT, slots: { beat, action } }];
  });
  return [setMeter, ...strongBeats];
}

/** The edit step that writes the meter's blocks over the old ones, or as a new stack when there are none, and those blocks as they will stand. */
export function writeMeterStep(
  api: PluginApi,
  meter: ToolMeter,
  old: readonly FoundBlock[],
  toolBlock: BlockId | undefined,
): WrittenBlocks & { blocks: FoundBlock[] } {
  const tools = api.services.get<ToolsService>('tools');
  const blocks = meterBlocks(meter, findBeatActions(api, toolBlock, old));
  const written = tools.writeAgainStep(api.program.read(), {
    blocks,
    made: old.map(({ id }) => id),
    label: 'meter-tool.steps.makeMeter',
    toolBlock,
  });
  const found = blocks.map((block, index) => ({ id: written.made[index] ?? '', block }));
  return { ...written, blocks: found };
}
