import type { EditStep, Project, ProgramApi } from '@rbs/plugin-api';
import { applyStep, isEmptyStep, reverseStep } from './apply-step';
import { describeStep } from './changed-message';
import type { ChangeSource } from './changed-message';
import { openProjectFile } from './open-project-file';
import type { OpenProblem } from './open-report';
import { listProjectPlugins } from './plugin-list';
import type { ProgramSetup } from './program-setup';
import { findSlotValues } from './slot-values';
import { writeProjectFile } from './write-project-file';

const HISTORY_LIMIT = 200; // not final (05 §4.5)

export type Program = ProgramApi & {
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  // Reads project.json text, replaces the project and clears the undo history (05 §4.5, §6).
  open(fileText: string): OpenProblem[];
  // Gives project.json text (05 §7).
  save(): string;
  // The title and the last-changed time are not edit steps, so they change no history (05 §4.2).
  // A new title sends `program.titleChanged`, so the title bar can show it.
  setTitle(title: string): void;
  setModified(modified: string): void;
  // A rebuild hands over the new plugin set; the project and its undo history stay (03 §11.2).
  changeSetup(setup: ProgramSetup): void;
};

type ProgramState = {
  setup: ProgramSetup;
  project: Project;
  undoSteps: EditStep[];
  redoSteps: EditStep[];
};

// Listeners hear this after the step is done, so an edit they make starts a new step (05 §5).
function sendChanged(state: ProgramState, step: EditStep, source: ChangeSource): void {
  state.setup.send('program.changed', describeStep(step, source));
}

function applyNewStep(state: ProgramState, step: EditStep): void {
  if (isEmptyStep(step)) return;
  const savedStep = structuredClone(step);
  state.project = applyStep(state.project, savedStep, state.setup);
  state.undoSteps = [...state.undoSteps, savedStep].slice(-HISTORY_LIMIT);
  state.redoSteps = [];
  sendChanged(state, savedStep, savedStep.source);
}

// Better lose the undo history than leave the project broken (05 §4.5).
function applyFromHistory(state: ProgramState, step: EditStep, source: ChangeSource): void {
  try {
    state.project = applyStep(state.project, step, state.setup);
  } catch (error) {
    state.undoSteps = [];
    state.redoSteps = [];
    throw error;
  }
  sendChanged(state, step, source);
}

function undo(state: ProgramState): void {
  const step = state.undoSteps.pop();
  if (step === undefined) return;
  state.redoSteps.push(step);
  applyFromHistory(state, reverseStep(step), 'undo');
}

function redo(state: ProgramState): void {
  const step = state.redoSteps.pop();
  if (step === undefined) return;
  state.undoSteps.push(step);
  applyFromHistory(state, step, 'redo');
}

function open(state: ProgramState, fileText: string): OpenProblem[] {
  const opened = openProjectFile(fileText, state.setup);
  state.project = opened.project;
  state.undoSteps = [];
  state.redoSteps = [];
  state.setup.send('program.opened', { id: opened.project.id, problems: opened.problems });
  return opened.problems;
}

export function createProgram(setup: ProgramSetup, firstProject: Project): Program {
  const state: ProgramState = {
    setup,
    project: firstProject,
    undoSteps: [],
    redoSteps: [],
  };
  return {
    read: () => state.project,
    apply: (step) => {
      applyNewStep(state, step);
    },
    undo: () => {
      undo(state);
    },
    redo: () => {
      redo(state);
    },
    findSlotValues: (slotType) => findSlotValues(state.project, state.setup, slotType),
    canUndo: () => state.undoSteps.length > 0,
    canRedo: () => state.redoSteps.length > 0,
    open: (fileText) => open(state, fileText),
    save: () => writeProjectFile(state.project, state.setup),
    setTitle: (title) => {
      state.project = { ...state.project, title };
      state.setup.send('program.titleChanged', { title });
    },
    // Changed in place: views compare project objects, and the time is not something they show (05 §4.2).
    setModified: (modified) => {
      state.project.modified = modified;
    },
    changeSetup: (newSetup) => {
      // The old set's plugins stay listed, so a plugin turned off keeps its version (05 §9.2).
      const plugins = listProjectPlugins(state.project, state.setup.plugins);
      state.project = { ...state.project, plugins };
      state.setup = newSetup;
    },
  };
}
