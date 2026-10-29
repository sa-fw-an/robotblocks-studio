import { useEffect, useState } from 'react';
import type { BlockId, EditStep, PluginApi, Position, Project, ToolWindow } from '@rbs/plugin-api';
import { readRulers } from '../read-setup';
import type { Ruler } from '../rulers';
import { restoreRulers, rulersToSave } from '../saved-rulers';
import { makeDrumMachineStep, makeRhythmsStep, placeFor } from '../write-blocks';
import type { SaveWords } from '../write-blocks';

/** The rulers now, and the rulers before each change, for the tool's own Undo (v3's undo). */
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

// One click is one edit step, so one undo takes every block it wrote back (05 §4.3).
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

// The window keeps the rulers shown, so closing and opening it again brings them back.
function useKeptRulers(toolWindow: ToolWindow, setup: Ruler[]) {
  const { openedFrom } = toolWindow;
  const [state, setState] = useState<RulerState>(() => ({
    rulers: restoreRulers(toolWindow.saved, openedFrom, setup),
    history: [],
  }));
  useEffect(() => {
    toolWindow.save(rulersToSave(openedFrom, state.rulers));
  }, [state.rulers]);
  return { state, setState };
}

/** The Rhythm Maker's rulers: changing one piece, undoing that, clearing, and saving as blocks. */
export function useRulers(api: PluginApi, toolWindow: ToolWindow) {
  const { openedFrom } = toolWindow;
  const [setup] = useState(() => readRulers(api.program.read(), openedFrom));
  const { state, setState } = useKeptRulers(toolWindow, setup);

  // Told from the click itself, not an effect: the App hands over a new toolWindow each time it draws.
  const markUnsaved = (hasUnsavedWork: boolean) => {
    toolWindow.setUnsavedWork(hasUnsavedWork);
  };
  const save = (makeStep: MakeStep) => {
    saveRulers(api, state.rulers, openedFrom, makeStep);
    markUnsaved(false);
  };
  return {
    rulers: state.rulers,
    canUndo: state.history.length > 0,
    editRuler: (index: number, change: (ruler: Ruler) => Ruler) => {
      setState((old) => changeRuler(old, index, change));
      markUnsaved(true);
    },
    undo: () => {
      setState(undoChange);
    },
    clear: () => {
      setState((old) => ({ rulers: setup, history: [...old.history, old.rulers] }));
      markUnsaved(true);
    },
    saveRhythms: () => {
      save(makeRhythmsStep);
    },
    saveDrumMachine: () => {
      save(makeDrumMachineStep);
    },
  };
}
