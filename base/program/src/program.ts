import type { EditStep, Project, ProgramApi } from '@rbs/plugin-api';
import { applyStep, isEmptyStep, reverseStep } from './apply-step';
import { describeStep } from './changed-message';
import type { ChangeSource } from './changed-message';
import { openProjectFile } from './open-project-file';
import type { OpenProblem } from './open-report';
import type { ProgramSetup } from './program-setup';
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
};

type ProgramState = {
  setup: ProgramSetup;
  project: Project;
  undoSteps: EditStep[];
  redoSteps: EditStep[];
  isSendingChanged: boolean;
};

// A listener that edits while handling program.changed could start an endless loop (05 §5).
function checkNotSending(state: ProgramState): void {
  if (state.isSendingChanged) {
    throw new Error('Wait until program.changed is handled before editing');
  }
}

function sendChanged(state: ProgramState, step: EditStep, source: ChangeSource): void {
  state.isSendingChanged = true;
  try {
    state.setup.send('program.changed', describeStep(step, source));
  } finally {
    state.isSendingChanged = false;
  }
}

function applyNewStep(state: ProgramState, step: EditStep): void {
  checkNotSending(state);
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
  checkNotSending(state);
  const step = state.undoSteps.pop();
  if (step === undefined) return;
  state.redoSteps.push(step);
  applyFromHistory(state, reverseStep(step), 'undo');
}

function redo(state: ProgramState): void {
  checkNotSending(state);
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
    isSendingChanged: false,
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
    canUndo: () => state.undoSteps.length > 0,
    canRedo: () => state.redoSteps.length > 0,
    open: (fileText) => open(state, fileText),
    save: () => writeProjectFile(state.project, setup),
  };
}
