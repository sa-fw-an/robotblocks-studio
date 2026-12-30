import { useState } from 'react';
import { applyAndShow } from '@rbs/plugin-api';
import type { BlockId, EditStep, PluginApi, Project, ToolWindow } from '@rbs/plugin-api';
import { readRulers } from '../read-setup';
import type { Ruler, RulerCell } from '../rulers';
import { restoreRulers, rulersToSave, upgradeOldRulers } from '../saved-rulers';
import { makeDrumMachineStep, makeRhythmsStep } from '../write-blocks';
import type { SaveWords } from '../write-blocks';

/** The rulers now, and the rulers before each change, for the tool's own Undo. */
type RulerState = { rulers: Ruler[]; history: Ruler[][] };

/** What the last save made, as a text key, and the rulers it saved. */
type Made = { rulers: Ruler[]; words: string };

type MakeStep = (
  project: Project,
  rulers: Ruler[],
  words: SaveWords,
  toolBlock: BlockId | undefined,
) => EditStep;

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
  applyAndShow(api, makeStep(project, rulers, words, openedFrom));
}

// The window keeps the rulers shown for its tool block, so closing and opening it again brings them back.
// An older project's rulers, in one tool-wide setting, are read once, when this block has none of its own.
function useKeptRulers(toolWindow: ToolWindow, setup: Ruler[]) {
  const [state, setState] = useState<RulerState>(() => {
    const kept = toolWindow.savedWork ?? upgradeOldRulers(toolWindow.saved, toolWindow.openedFrom);
    return { rulers: restoreRulers(kept, setup), history: [] };
  });
  // Only a change is kept: opening the tool is none.
  const keepState = (next: RulerState) => {
    setState(next);
    if (next.rulers !== state.rulers) toolWindow.saveWork(rulersToSave(next.rulers));
  };
  return { state, keepState };
}

/** The Rhythm Maker's rulers: changing one piece, undoing that, clearing, and saving as blocks. */
export function useRulers(api: PluginApi, toolWindow: ToolWindow) {
  const { openedFrom } = toolWindow;
  const [setup] = useState(() => readRulers(api.program.read(), openedFrom));
  const { state, keepState } = useKeptRulers(toolWindow, setup);
  const [made, setMade] = useState<Made | undefined>(undefined);

  const save = (makeStep: MakeStep, madeWords: string) => {
    saveRulers(api, state.rulers, openedFrom, makeStep);
    setMade({ rulers: state.rulers, words: madeWords });
  };
  return {
    rulers: state.rulers,
    // The status line says what the last save made until the rulers change.
    madeWords: made?.rulers === state.rulers ? made.words : undefined,
    canUndo: state.history.length > 0,
    editRuler: (index: number, change: (ruler: Ruler) => Ruler) => {
      keepState(changeRuler(state, index, change));
    },
    // Another person may have changed the other rulers while this one was tapped.
    keepTapped: (index: number, cells: RulerCell[]) => {
      const rulers = restoreRulers(toolWindow.savedWork, state.rulers);
      keepState(changeRuler({ ...state, rulers }, index, (ruler) => ({ ...ruler, cells })));
    },
    undo: () => {
      keepState(undoChange(state));
    },
    clear: () => {
      keepState({ rulers: setup, history: [...state.history, state.rulers] });
    },
    saveRhythms: () => {
      save(makeRhythmsStep, 'madeRhythms');
    },
    saveDrumMachine: () => {
      save(makeDrumMachineStep, 'madeDrumMachine');
    },
  };
}
