import { useState } from 'react';
import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';
import { findMeterBlocks, readSetupMeter, writeMeterStep } from './meter-blocks';
import type { ToolMeter } from './meter-model';
import { madeBlocksOf, meterToSave, restoreMeter } from './saved-meter';

/** What the last Make blocks did: added new blocks, or changed the ones there. */
export type Made = 'made' | 'updated' | undefined;

/** The meter being changed, and what the bar's actions do to it. */
export function useMeterTool({ api, toolWindow }: ToolProps) {
  // The blocks to change may come and go while the tool is open.
  useRedrawOnProjectChange(api);
  const { openedFrom } = toolWindow;
  const [madeIds, setMadeIds] = useState(() => madeBlocksOf(toolWindow.savedWork));
  const blocks = findMeterBlocks(api, madeIds);
  const setup = readSetupMeter(api, openedFrom, blocks);
  const [meter, setMeter] = useState(() => restoreMeter(toolWindow.savedWork, setup));
  const [made, setMade] = useState<Made>(undefined);
  const change = (changed: ToolMeter) => {
    setMeter(changed);
    setMade(undefined);
    toolWindow.saveWork(meterToSave(changed, setup, madeIds));
  };
  return {
    meter,
    made,
    isUpdate: blocks.length > 0,
    change,
    // Back to the meter the tool block holds, as when the tool opened.
    reset: () => {
      change(setup);
    },
    makeBlocks: () => {
      const written = writeMeterStep(api, meter, blocks, openedFrom);
      toolWindow.saveWork(meterToSave(meter, setup, written.made), written.step);
      setMadeIds(written.made);
      setMade(blocks.length > 0 ? 'updated' : 'made');
      if (blocks.length > 0 && written.made[0] !== undefined) api.tools.showBlock(written.made[0]);
    },
  };
}
