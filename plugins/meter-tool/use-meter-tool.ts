import { useState } from 'react';
import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../music/services';
import { findMeterBlocks, readSetupMeter, writeMeterStep } from './meter-blocks';
import { makeMeter } from './meter-model';
import type { ToolMeter } from './meter-model';
import { madeBlocksOf, meterToSave, restoreMeter } from './saved-meter';

/** What the last Make blocks did: added new blocks, or changed the ones there. */
export type Made = 'made' | 'updated' | undefined;

const FOUR_FOUR = makeMeter(4, { top: 1, bottom: 4 });

/** The meter being changed, and what the bar's actions do to it. */
export function useMeterTool({ api, toolWindow }: ToolProps) {
  // The blocks to change may come and go while the tool is open.
  useRedrawOnProjectChange(api);
  const { openedFrom } = toolWindow;
  const [madeIds, setMadeIds] = useState(() => madeBlocksOf(toolWindow.savedWork));
  const blocks = findMeterBlocks(api, madeIds);
  // Kept work is known by its blocks, so a new meter in Settings must not change the setup and lose it.
  const setup = readSetupMeter(api, openedFrom, blocks, FOUR_FOUR);
  const { beatsPerBar, beatValue } = api.services
    .get<MusicSettingsService>('music.settings')
    .startingMusic().meter;
  const start = readSetupMeter(api, openedFrom, blocks, makeMeter(beatsPerBar, beatValue));
  const [meter, setMeter] = useState(() => restoreMeter(toolWindow.savedWork, setup) ?? start);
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
      change(start);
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
