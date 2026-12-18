import type { BlockId, NewBlock, PluginApi } from '@rbs/plugin-api';
import type { FoundBlock, ToolsService } from '../tools/services';
import { beatValueSlot, readSetMeter } from './meter-model';
import type { ToolMeter } from './meter-model';

// The beats of the `on-strong-beat` blocks in the setup that fall in the bar, like 1 and 3 for 5/8 as 2+3.
function readStrongBeats(setup: readonly FoundBlock[], beats: number): number[] {
  const strongBeats = new Set<number>();
  for (const { block } of setup) {
    const beat = block.slots?.beat;
    if (block.name !== 'music.on-strong-beat' || typeof beat !== 'number') continue;
    if (Number.isInteger(beat) && beat >= 1 && beat <= beats) strongBeats.add(beat);
  }
  return [...strongBeats].toSorted((left, right) => left - right);
}

/** The meter of the first `set-meter` block inside the tool block, else 4/4, with the strong beats of its `on-strong-beat` blocks, else the meter's own. */
export function readSetupMeter(api: PluginApi, toolBlock: BlockId | undefined): ToolMeter {
  const tools = api.services.get<ToolsService>('tools');
  const setup = tools.listSetup(api.program.read(), toolBlock);
  const setMeter = setup.find((found) => found.block.name === 'music.set-meter');
  const meter = readSetMeter(setMeter?.block.slots);
  const strongBeats = readStrongBeats(setup, meter.beats);
  return strongBeats.length === 0 ? meter : { ...meter, strongBeats };
}

/** `set-meter`, then an `on-strong-beat` for each strong beat that runs the action called `action`. */
export function meterBlocks(meter: ToolMeter): NewBlock[] {
  const setMeter = {
    name: 'music.set-meter',
    slots: { beats: meter.beats, value: beatValueSlot(meter.beatValue) },
  };
  const strongBeats = meter.strongBeats.map((beat) => ({
    name: 'music.on-strong-beat',
    slots: { beat, action: 'action' },
  }));
  return [setMeter, ...strongBeats];
}

/** Writes the meter's blocks in one edit step, so one undo takes them back. */
export function makeMeterBlocks(
  api: PluginApi,
  meter: ToolMeter,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  api.program.apply(
    tools.addStackStep(
      api.program.read(),
      meterBlocks(meter),
      'meter-tool.steps.makeMeter',
      toolBlock,
    ),
  );
}
