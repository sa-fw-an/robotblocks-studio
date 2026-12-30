import { useEffect, useRef, useState } from 'react';
import { applyAndShow } from '@rbs/plugin-api';
import type { BlockId, PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { ToolsService } from '../tools/services';
import { defineModeBlocks } from './mode-blocks';
import type { ModeForBlocks } from './mode-blocks';
import type { ModeSteps } from './mode-pattern';
import { browserData, readOwnModes } from './own-modes';
import type { OwnMode } from './own-modes';
import { playMode } from './play-mode';
import { readSetup, startMode } from './start-mode';
import { tuningChoice } from './wheel-tunings';
import type { WheelMode } from './wheel-tunings';

/** Writes the mode as a `define-mode` block, after a `set-temperament` when not in 12 equal steps, in one edit step, so one undo takes it back. */
export function makeModeBlocks(
  api: PluginApi,
  mode: ModeForBlocks,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const step = tools.addStackStep(
    api.program.read(),
    defineModeBlocks(mode),
    'mode-wheel.steps.makeMode',
    toolBlock,
  );
  applyAndShow(api, step);
}

// Each tuning keeps the last mode the wheel showed in it, so switching back brings that mode back.
function useRemembered(start: WheelMode) {
  const [remembered, setRemembered] = useState(() => ({ [tuningChoice(start)]: start.steps }));
  return {
    rememberedFor: (choice: string): ModeSteps | undefined => remembered[choice],
    remember: (mode: WheelMode) => {
      setRemembered({ ...remembered, [tuningChoice(mode)]: mode.steps });
    },
  };
}

/** The mode wheel's mode, the modes before each change, for undo, the last mode of each tuning, and the modes a person saved. */
export function useModeSteps(api: PluginApi, toolWindow: ToolWindow) {
  const [mode, setMode] = useState(() => startMode(api, toolWindow));
  const [history, setHistory] = useState<WheelMode[]>([]);
  const [ownModes, setOwnModes] = useState(() => readOwnModes(api, toolWindow.saved));
  const { rememberedFor, remember } = useRemembered(mode);
  const show = (next: WheelMode) => {
    setMode(next);
    remember(next);
    toolWindow.saveWork({
      steps: [...next.steps],
      tuning: next.tuning,
      setup: readSetup(api, toolWindow),
    });
    // The browser keeps it too, so a new project's wheel starts from the last mode.
    toolWindow.save(browserData(next, ownModes));
  };
  const retune = (next: WheelMode) => {
    setHistory([...history, mode]);
    show(next);
  };
  // Saved modes are the browser's, so every project has them.
  const changeOwnModes = (changed: OwnMode[]) => {
    setOwnModes(changed);
    toolWindow.save(browserData(mode, changed));
  };
  return {
    ...{ mode, ownModes, retune, rememberedFor },
    steps: mode.steps,
    changeOwnModes,
    canUndo: history.length > 0,
    change: (steps: ModeSteps) => {
      retune({ ...mode, steps });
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
export function usePlayMode(api: PluginApi, mode: WheelMode) {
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
      stopPlaying.current = playMode(api, mode, (step) => {
        setPlayingStep(step);
        if (step !== undefined) return;
        stopPlaying.current = undefined;
        setIsPlaying(false);
      });
    },
  };
}
