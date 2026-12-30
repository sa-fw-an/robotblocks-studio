import { useState } from 'react';
import { showMade, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { EditStep, ToolProps, ToolWindow } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { FoundBlock } from '../tools/services';
import {
  keptInProgram,
  madeBlocksOf,
  restoreMetronomes,
  wasLinked,
  workToSave,
} from './saved-metronomes';
import type { TempoWork } from './saved-metronomes';
import {
  canChangeInPlace,
  changeTempoStep,
  findTempoBlocks,
  readMetronomes,
  readSetupMetronomes,
  writeTempoStep,
} from './tempo-blocks';
import type { Metronome } from './tempo-blocks';
import { DEFAULT_TEMPO } from './tempo-model';

type Start = () => readonly Metronome[];

/** What the last Make blocks did: added new blocks, or changed the ones there. */
export type Made = 'made' | 'updated' | undefined;

// A tempo changed in the program's blocks since the tool last saw them shows in the tool too, so Update blocks never puts
// the old one back.
function useFollowedTempos(toolWindow: ToolWindow, blocks: readonly FoundBlock[], start: Start) {
  const [own, setOwn] = useState(start);
  const inProgram = readMetronomes(blocks);
  const [seen, setSeen] = useState(() => keptInProgram(toolWindow.savedWork) ?? inProgram);
  const isChanged = JSON.stringify(inProgram) !== JSON.stringify(seen);
  if (isChanged) setSeen(inProgram);
  const isFollowed = isChanged && seen.length > 0 && canChangeInPlace(blocks, own);
  if (isFollowed) setOwn(inProgram);
  return { own: isFollowed ? inProgram : own, setOwn };
}

// The metronomes as shown now, and the program's tempo blocks they are written to.
function useShownTempos({ api, toolWindow }: ToolProps) {
  // The program's tempo blocks may change, come and go while the tool is open.
  useRedrawOnProjectChange(api);
  const { openedFrom, savedWork } = toolWindow;
  const [madeIds, setMadeIds] = useState(() => madeBlocksOf(savedWork));
  const blocks = findTempoBlocks(api, madeIds);
  // Kept work is known by its blocks, so a new tempo in Settings must not change the setup and lose it.
  const setup = readSetupMetronomes(api, openedFrom, blocks, DEFAULT_TEMPO);
  const projectTempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  const { own, setOwn } = useFollowedTempos(toolWindow, blocks, () =>
    restoreMetronomes(savedWork, setup, readSetupMetronomes(api, openedFrom, blocks, projectTempo)),
  );
  const [isLinkWanted, setIsLinkWanted] = useState(() => wasLinked(savedWork));
  const canLink = canChangeInPlace(blocks, own);
  const isLinked = isLinkWanted && canLink;
  // While linked, the blocks are the tempo: a change to them in the editor shows here too.
  const metronomes = isLinked ? readMetronomes(blocks) : own;
  return {
    ...{ blocks, setup, metronomes, canLink, isLinked },
    ...{ madeIds, setMadeIds, setOwn, isLinkWanted, setIsLinkWanted },
  };
}

/** The metronomes, the live link to the program's tempo blocks, and what the tool does with them. */
export function useTempoTool(props: ToolProps) {
  const { api, toolWindow } = props;
  const shown = useShownTempos(props);
  const { blocks, setup, metronomes, canLink, isLinked, isLinkWanted } = shown;
  const [made, setMade] = useState<Made>(undefined);

  const save = (changed: readonly Metronome[], work: Partial<TempoWork>, step?: EditStep) => {
    shown.setOwn(changed);
    // A step types these tempos in the blocks, so they then hold them.
    const inProgram = step === undefined ? readMetronomes(blocks) : changed;
    const kept = { setup, made: shown.madeIds, isLinked: isLinkWanted, inProgram, ...work };
    toolWindow.saveWork(workToSave({ ...kept, metronomes: changed }), step);
  };
  const change = (changed: readonly Metronome[], shouldLink: boolean) => {
    const step = shouldLink && canLink ? changeTempoStep(blocks, changed) : undefined;
    save(changed, { isLinked: shouldLink }, step);
    setMade(undefined);
  };
  const makeBlocks = () => {
    const written = writeTempoStep(api, metronomes, blocks, toolWindow.openedFrom);
    save(metronomes, { made: written.made }, written.step);
    shown.setMadeIds(written.made);
    setMade(blocks.length > 0 ? 'updated' : 'made');
    showMade(api, written.made);
  };
  return {
    ...{ metronomes, made, canLink, isLinked, makeBlocks },
    isUpdate: blocks.length > 0,
    setTempo: (index: number, bpm: number) => {
      if (metronomes[index]?.bpm === bpm) return;
      const changed = metronomes.map((old, place) => (place === index ? { ...old, bpm } : old));
      change(changed, isLinkWanted);
    },
    // Turning the link on types the tool's tempo in the blocks at once, so both are the same from the start.
    link: (shouldLink: boolean) => {
      shown.setIsLinkWanted(shouldLink);
      change(metronomes, shouldLink);
    },
  };
}

export type TempoTool = ReturnType<typeof useTempoTool>;
