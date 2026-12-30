import { useState } from 'react';
import { showMade, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { EditStep, PluginApi, ToolProps } from '@rbs/plugin-api';
import type { MusicSettingsService } from '../music/services';
import type { FoundBlock } from '../tools/services';
import {
  findMeterBlocks,
  followBlocks,
  readBlocksMeter,
  readSetupMeter,
  writeMeterStep,
} from './meter-blocks';
import { isSameMeter, makeMeter } from './meter-model';
import type { ToolMeter } from './meter-model';
import { keptInProgram, madeBlocksOf, meterToSave, restoreMeter } from './saved-meter';
import type { MeterWork } from './saved-meter';

/** What the last Make blocks did: added new blocks, or changed the ones there. */
export type Made = 'made' | 'updated' | undefined;

const FOUR_FOUR = makeMeter(4, { top: 1, bottom: 4 });

// The meter the program's own blocks hold; undefined when there are none.
function readInProgram(blocks: readonly FoundBlock[]): ToolMeter | undefined {
  return blocks.length === 0 ? undefined : readBlocksMeter(blocks, FOUR_FOUR);
}

function startingMeter(api: PluginApi): ToolMeter {
  const { beatsPerBar, beatValue } = api.services
    .get<MusicSettingsService>('music.settings')
    .startingMusic().meter;
  return makeMeter(beatsPerBar, beatValue);
}

// The meter shown, and the program's meter blocks it is written to.
function useShownMeter({ api, toolWindow }: ToolProps) {
  // The blocks to change may come and go while the tool is open.
  useRedrawOnProjectChange(api);
  const { openedFrom, savedWork } = toolWindow;
  const [madeIds, setMadeIds] = useState(() => madeBlocksOf(savedWork));
  const blocks = findMeterBlocks(api, madeIds);
  // Kept work is known by its blocks, so a new meter in Settings must not change the setup and lose it.
  const setup = readSetupMeter(api, openedFrom, blocks, FOUR_FOUR);
  const start = readSetupMeter(api, openedFrom, blocks, startingMeter(api));
  const [meter, setMeter] = useState(() => restoreMeter(savedWork, setup) ?? start);
  const inProgram = readInProgram(blocks);
  const [seen, setSeen] = useState(() => keptInProgram(savedWork) ?? inProgram);
  // A meter changed in the program's blocks shows here too, so Update blocks never puts the old one back.
  const isChanged = inProgram !== undefined && seen !== undefined && !isSameMeter(inProgram, seen);
  const shown = isChanged ? followBlocks(meter, blocks) : meter;
  if (shown !== meter) setMeter(shown);
  if (isChanged || (seen === undefined) !== (inProgram === undefined)) setSeen(inProgram);
  return { blocks, setup, start, inProgram, meter: shown, setMeter, madeIds, setMadeIds };
}

/** The meter being changed, and what the bar's actions do to it. */
export function useMeterTool(props: ToolProps) {
  const { api, toolWindow } = props;
  const shown = useShownMeter(props);
  const { blocks, setup, start, inProgram, meter, madeIds } = shown;
  const [madeFrom, setMadeFrom] = useState<{ meter: ToolMeter; made: Made }>();
  const save = (work: Partial<MeterWork>, step?: EditStep) => {
    toolWindow.saveWork(meterToSave({ meter, setup, made: madeIds, inProgram, ...work }), step);
  };
  const change = (changed: ToolMeter) => {
    shown.setMeter(changed);
    save({ meter: changed });
  };
  return {
    meter,
    // The made words stay until the meter changes, since every change makes a new meter.
    made: madeFrom?.meter === meter ? madeFrom.made : undefined,
    isUpdate: blocks.length > 0,
    change,
    // Back to the meter the tool block holds, as when the tool opened.
    reset: () => {
      change(start);
    },
    makeBlocks: () => {
      const { openedFrom } = toolWindow;
      const { step, made, blocks: written } = writeMeterStep(api, meter, blocks, openedFrom);
      const setupThen = readSetupMeter(api, openedFrom, written, FOUR_FOUR);
      save({ made, setup: setupThen, inProgram: readInProgram(written) }, step);
      shown.setMadeIds(made);
      setMadeFrom({ meter, made: blocks.length > 0 ? 'updated' : 'made' });
      showMade(api, made);
    },
  };
}
