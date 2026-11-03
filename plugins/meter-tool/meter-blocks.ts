import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { NewBlock, ToolsService } from '../tools/services';
import { beatValueSlot, readSetMeter } from './meter-model';
import type { ToolMeter } from './meter-model';

/** The meter of the first `set-meter` block inside the tool block, else 4/4 (04 §11.4). */
export function readSetupMeter(api: PluginApi, toolBlock: BlockId | undefined): ToolMeter {
  const tools = api.services.get<ToolsService>('tools');
  const setup = tools.listSetup(api.program.read(), toolBlock);
  return readSetMeter(setup.find((found) => found.block.name === 'music.set-meter')?.block.slots);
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

/** Writes the meter's blocks in one edit step, so one undo takes them back (05 §4.3). */
export function makeMeterBlocks(api: PluginApi, meter: ToolMeter): void {
  const tools = api.services.get<ToolsService>('tools');
  api.program.apply(
    tools.addStackStep(api.program.read(), meterBlocks(meter), 'meter-tool.steps.makeMeter'),
  );
}
