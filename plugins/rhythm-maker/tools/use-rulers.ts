import { useEffect, useRef, useState } from 'react';
import type { BlockId, EditStep, PluginApi, Position, Project, ToolWindow } from '@rbs/plugin-api';
import { readRulers } from '../read-setup';
import type { Ruler } from '../rulers';
import { restoreRulers, rulersToSave, upgradeOldRulers } from '../saved-rulers';
import { makeDrumMachineStep, makeRhythmsStep, placeFor } from '../write-blocks';
import type { SaveWords } from '../write-blocks';

/** The rulers now, and the rulers before each change, for the tool's own Undo. */
type RulerState = { rulers: Ruler[]; history: Ruler[][] };

type MakeStep = (project: Project, rulers: Ruler[], words: SaveWords, at: Position) => EditStep;

function changeRuler(old: RulerState, index: number, change: (ruler: Ruler) => Ruler): RulerState {
  const ruler = old.rulers[index];
  const changed = ruler === undefined ? ruler : change(ruler);
  if (changed === undefined || changed === ruler) return old;
  return { rulers: old.rulers.with(index, changed), history: [...old.history, old.rulers] };
}

function undoChange(old: RulerState): RulerState {
  const before = old.history.at(-1);
  return before === undefined ? old : { rulers: before, history: old.history.slice(0, -1) };
}

// One click is one edit step, so one undo takes every block it wrote back.
function saveRulers(
  api: PluginApi,
  rulers: Ruler[],
  openedFrom: BlockId | undefined,
  makeStep: MakeStep,
): void {
  const project = api.program.read();
  const words = {
    rhythm: api.text.find('tool.rhythmName'),
    drumAction: api.text.find('tool.drumAction'),
  };
  api.program.apply(makeStep(project, rulers, words, placeFor(project, openedFrom)));
  api.announce('tool.saved');
}

// The window keeps the rulers shown for its tool block, so closing and opening it again brings them back.
// Rulers v0.8.9 kept in its one tool-wide setting are read once, when this block has none of its own.
function useKeptRulers(toolWindow: ToolWindow, setup: Ruler[]) {
  const [state, setState] = useState<RulerState>(() => {
    const kept = toolWindow.savedWork ?? upgradeOldRulers(toolWindow.saved, toolWindow.openedFrom);
    return { rulers: restoreRulers(kept, setup), history: [] };
  });
  // Opening the tool is no change, and only the newest 20 kept works stay, so only a change is saved.
  const isOpening = useRef(true);
  useEffect(() => {
    if (isOpening.current) {
      isOpening.current = false;
      return;
    }
    toolWindow.saveWork(rulersToSave(state.rulers));
  }, [state.rulers]);
  return { state, setState };
}

/** The Rhythm Maker's rulers: changing one piece, undoing that, clearing, and saving as blocks. */
export function useRulers(api: PluginApi, toolWindow: ToolWindow) {
  const { openedFrom } = toolWindow;
  const [setup] = useState(() => readRulers(api.program.read(), openedFrom));
  const { state, setState } = useKeptRulers(toolWindow, setup);

  // Unsaved work is told from the click itself, not an effect: the App hands over a new toolWindow each time it draws.
  const save = (makeStep: MakeStep) => {
    saveRulers(api, state.rulers, openedFrom, makeStep);
    toolWindow.setUnsavedWork(false);
  };
  return {
    rulers: state.rulers,
    canUndo: state.history.length > 0,
    editRuler: (index: number, change: (ruler: Ruler) => Ruler) => {
      setState((old) => changeRuler(old, index, change));
      toolWindow.setUnsavedWork(true);
    },
    undo: () => {
      setState(undoChange);
    },
    clear: () => {
      setState((old) => ({ rulers: setup, history: [...old.history, old.rulers] }));
      toolWindow.setUnsavedWork(true);
    },
    saveRhythms: () => {
      save(makeRhythmsStep);
    },
    saveDrumMachine: () => {
      save(makeDrumMachineStep);
    },
  };
}
