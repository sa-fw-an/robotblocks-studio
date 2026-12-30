import { listChain } from '@rbs/plugin-api';
import type { BlockId, NewBlock, PlainValue, PluginApi, ProjectSlotValue } from '@rbs/plugin-api';
import type { FoundBlock, ToolsService, WrittenBlocks } from '../tools/services';
import { beatValueSlot, readSetMeter } from './meter-model';
import type { ToolMeter } from './meter-model';

const SET_METER = 'music.set-meter';
const ON_STRONG_BEAT = 'music.on-strong-beat';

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

/** The meter the tool starts with: the first `set-meter` inside the tool block, else the program's own meter blocks, else `meterWithout`. Its strong beats are those of the `on-strong-beat` blocks, else the meter's own. */
export function readSetupMeter(
  api: PluginApi,
  toolBlock: BlockId | undefined,
  programBlocks: readonly FoundBlock[],
  meterWithout: ToolMeter,
): ToolMeter {
  const tools = api.services.get<ToolsService>('tools');
  const inToolBlock = tools.listSetup(api.program.read(), toolBlock);
  const isSetMeter = (found: FoundBlock) => found.block.name === SET_METER;
  const setup = inToolBlock.some(isSetMeter) ? inToolBlock : [...programBlocks, ...inToolBlock];
  const setMeter = setup.find(isSetMeter);
  const meter = setMeter === undefined ? meterWithout : readSetMeter(setMeter.block.slots);
  const strongBeats = readStrongBeats(setup, meter.beats);
  return strongBeats.length === 0 ? meter : { ...meter, strongBeats };
}

// A strong beat runs the action its old block ran, a new one the action of the first old block.
function actionOf(beat: number, old: readonly FoundBlock[]): ProjectSlotValue {
  const strongBeats = old.filter(({ block }) => block.name === ON_STRONG_BEAT);
  const same = strongBeats.find(({ block }) => block.slots?.beat === beat) ?? strongBeats[0];
  return same?.block.slots?.action ?? 'action';
}

/** `set-meter`, then an `on-strong-beat` for each strong beat, running the action it ran in the `old` blocks, else `action`. */
export function meterBlocks(meter: ToolMeter, old: readonly FoundBlock[]): NewBlock[] {
  const setMeter = {
    name: SET_METER,
    slots: { beats: meter.beats, value: beatValueSlot(meter.beatValue) },
  };
  const strongBeats = meter.strongBeats.map((beat) => ({
    name: ON_STRONG_BEAT,
    slots: { beat, action: actionOf(beat, old) },
  }));
  return [setMeter, ...strongBeats];
}

/** The edit step that writes the meter's blocks over the old ones, or as a new stack when there are none. */
export function writeMeterStep(
  api: PluginApi,
  meter: ToolMeter,
  old: readonly FoundBlock[],
  toolBlock: BlockId | undefined,
): WrittenBlocks {
  const tools = api.services.get<ToolsService>('tools');
  return tools.writeAgainStep(api.program.read(), {
    blocks: meterBlocks(meter, old),
    made: old.map(({ id }) => id),
    label: 'meter-tool.steps.makeMeter',
    toolBlock,
  });
}
