import { useEffect, useRef, useState } from 'react';
import type { BlockId, PlainValue, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { MusicModesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { defineModeBlock } from './mode-blocks';
import { STEPS_PER_OCTAVE, clearSteps, stepsOfMode } from './mode-pattern';
import type { ModeSteps } from './mode-pattern';
import { playMode } from './play-mode';

function isSavedSteps(saved: PlainValue | undefined): saved is boolean[] {
  return (
    Array.isArray(saved) &&
    saved.length === STEPS_PER_OCTAVE &&
    saved.every((isIn) => typeof isIn === 'boolean') &&
    saved[0] === true
  );
}

// A `set-key` block inside the tool block picks the mode to start from; else the last mode, else major.
function startSteps(api: PluginApi, toolWindow: ToolWindow): ModeSteps {
  const tools = api.services.get<ToolsService>('tools');
  const setup = tools.listSetup(api.program.read(), toolWindow.openedFrom);
  const mode = setup.find((found) => found.block.name === 'music.set-key')?.block.slots?.mode;
  const modes = api.services.get<MusicModesService>('music.modes').listModes();
  const fromSetup = typeof mode === 'string' ? stepsOfMode(mode, modes) : undefined;
  if (fromSetup !== undefined) return fromSetup;
  if (isSavedSteps(toolWindow.saved)) return toolWindow.saved;
  return stepsOfMode('major', modes) ?? clearSteps();
}

/** Writes the mode as a `define-mode` block, in one edit step, so one undo takes it back. */
export function makeModeBlocks(
  api: PluginApi,
  steps: ModeSteps,
  name: string,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const step = tools.addStackStep(
    api.program.read(),
    [defineModeBlock(steps, name)],
    'mode-wheel.steps.makeMode',
    toolBlock,
  );
  api.program.apply(step);
}

/** The mode wheel's steps, and the steps before each change, for undo. */
export function useModeSteps(api: PluginApi, toolWindow: ToolWindow) {
  const [steps, setSteps] = useState(() => startSteps(api, toolWindow));
  const [history, setHistory] = useState<ModeSteps[]>([]);
  const show = (next: ModeSteps) => {
    setSteps(next);
    toolWindow.save([...next]);
    toolWindow.setUnsavedWork(true);
  };
  return {
    steps,
    canUndo: history.length > 0,
    change: (next: ModeSteps) => {
      setHistory([...history, steps]);
      show(next);
    },
    undo: () => {
      const before = history.at(-1);
      if (before === undefined) return;
      setHistory(history.slice(0, -1));
      show(before);
    },
  };
}

/** Playing the mode up and down: the step sounding now, and a press that starts or stops it. */
export function usePlayMode(api: PluginApi, steps: ModeSteps) {
  const [playingStep, setPlayingStep] = useState<number | undefined>(undefined);
  const [isPlaying, setIsPlaying] = useState(false);
  const stopPlaying = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopPlaying.current?.(), []);
  return {
    playingStep,
    isPlaying,
    togglePlay: () => {
      if (stopPlaying.current !== undefined) {
        stopPlaying.current();
        return;
      }
      setIsPlaying(true);
      stopPlaying.current = playMode(api, steps, (step) => {
        setPlayingStep(step);
        if (step !== undefined) return;
        stopPlaying.current = undefined;
        setIsPlaying(false);
      });
    },
  };
}
