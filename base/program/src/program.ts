import type { EditStep, Project, ProgramApi, SharedProject, SharingOptions } from '@rbs/plugin-api';
import { applyStep, isEmptyStep, reverseStep } from './apply-step';
import { describeShared, describeStep } from './changed-message';
import type { ChangeSource } from './changed-message';
import { joinVisit } from './join-visit';
import { fitStep } from './fit-step';
import { mergeProjectFile } from './merge-project';
import { openProjectFile } from './open-project-file';
import type { OpenProblem } from './open-report';
import type { PasteSetup } from './paste-fragment';
import { listProjectPlugins } from './plugin-list';
import type { ProgramSetup } from './program-setup';
import {
  addWaiting,
  dropFirstStep,
  putWaitingBack,
  receiveSteps,
  startSharing,
} from './shared-steps';
import type { SharedState } from './shared-steps';
import { findSlotValues } from './slot-values';
import { writeProjectFile } from './write-project-file';

const HISTORY_LIMIT = 200;
// One run's edits share one undo step with this label, "Changes made while running".
const RUN_GROUP_LABEL = 'program.changesWhileRunning';

export type Program = ProgramApi & {
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  // Reads project.json text, replaces the project and clears the undo history.
  open(fileText: string): OpenProblem[];
  // Reads project.json text the way `open` does, with upgrades and repairs, but leaves the open project as it is.
  check(fileText: string): { project: Project; problems: OpenProblem[] };
  // Adds another project's blocks and files as one edit step, then sends `program.merged` with what the open check found.
  merge(fileText: string, place: PasteSetup): OpenProblem[];
  // Gives project.json text.
  save(): string;
  // The title, the last-changed time and the app version are not edit steps, so they change no history.
  // A new title sends `program.titleChanged`, so the title bar can show it.
  setTitle(title: string): void;
  setModified(modified: string): void;
  // The version of the app that saves the project.
  setAppVersion(appVersion: string): void;
  // A rebuild hands over the new plugin set; the project and its undo history stay.
  changeSetup(setup: ProgramSetup): void;
  // Starts a visit to a tool. The function it gives back joins the visit's last steps with this label into one undo step.
  startVisit(label: string): () => void;
  // The run stopped or finished: its next edits start a new undo step.
  closeRunGroup(): void;
  // Shares the open project with other people's apps, as `api.sharing.start` says.
  share(options: SharingOptions): SharedProject;
  // True while other people's apps share the open project.
  isShared(): boolean;
};

type ProgramState = {
  setup: ProgramSetup;
  project: Project;
  undoSteps: EditStep[];
  redoSteps: EditStep[];
  // True while the last undo step is the running program's group, still open for more of its edits.
  isRunGroupOpen: boolean;
  // Set while the project is shared.
  shared?: SharedState;
};

// Listeners hear this after the step is done, so an edit they make starts a new step.
function sendChanged(state: ProgramState, step: EditStep, source: ChangeSource): void {
  state.setup.send('program.changed', describeStep(step, source));
}

// A running program's edits join its open group, so one undo takes them all back.
function addToHistory(state: ProgramState, step: EditStep): void {
  const group = state.undoSteps.at(-1);
  // The group is added to in place: copying it for each edit would get slower as the run goes on.
  if (step.source === 'run' && state.isRunGroupOpen && group !== undefined) {
    for (const change of step.changes) group.changes.push(change);
    group.focus = step.focus;
    return;
  }
  // A run's group gets its own list of changes, so adding to it never changes the step it came from.
  const kept =
    step.source === 'run' ? { ...step, label: RUN_GROUP_LABEL, changes: [...step.changes] } : step;
  state.undoSteps = [...state.undoSteps, kept].slice(-HISTORY_LIMIT);
  // A user's edit closes the group; the program's next edit starts a new one.
  state.isRunGroupOpen = step.source === 'run';
}

// The step with what each plugin adds to it, like blocks that follow a new name.
function withPluginChanges(state: ProgramState, step: EditStep): EditStep {
  const { project, setup } = state;
  const findBlock = (fullName: string) => setup.findBlock(fullName);
  const added = setup.plugins.flatMap(
    (plugin) => plugin.addToStep?.({ step, project, findBlock }) ?? [],
  );
  return { ...step, changes: [...step.changes, ...added] };
}

function applyNewStep(state: ProgramState, step: EditStep): void {
  if (isEmptyStep(step)) return;
  const savedStep = structuredClone(withPluginChanges(state, step));
  state.project = applyStep(state.project, savedStep, state.setup);
  addToHistory(state, savedStep);
  state.redoSteps = [];
  sendChanged(state, savedStep, savedStep.source);
  addWaiting(state.shared, savedStep);
}

// Undoes or redoes one step, and gives it as it fitted. Alone, a step always fits: if not, better lose
// the undo history than leave the project broken. Shared, someone may have changed the same thing since.
function applyFromHistory(state: ProgramState, step: EditStep): EditStep | undefined {
  try {
    const fitted = fitStep(state.project, step, state.setup);
    state.project = fitted.project;
    return fitted.step;
  } catch (error) {
    if (state.shared !== undefined) {
      state.setup.send('program.undoDropped', {});
      return undefined;
    }
    state.undoSteps = [];
    state.redoSteps = [];
    throw error;
  }
}

function undo(state: ProgramState): void {
  state.isRunGroupOpen = false;
  const step = state.undoSteps.pop();
  if (step === undefined) return;
  const undone = applyFromHistory(state, reverseStep(step));
  if (undone === undefined) return;
  state.redoSteps.push(state.shared === undefined ? step : reverseStep(undone));
  sendChanged(state, undone, 'undo');
  addWaiting(state.shared, undone);
}

function redo(state: ProgramState): void {
  state.isRunGroupOpen = false;
  const step = state.redoSteps.pop();
  if (step === undefined) return;
  const redone = applyFromHistory(state, step);
  if (redone === undefined) return;
  state.undoSteps.push(state.shared === undefined ? step : redone);
  sendChanged(state, redone, 'redo');
  addWaiting(state.shared, redone);
}

// Undo keeps the same step objects, so the last step before the visit still marks where it began.
function startVisit(state: ProgramState, label: string): () => void {
  const lastBefore = state.undoSteps.at(-1);
  return () => {
    state.undoSteps = joinVisit(state.undoSteps, label, lastBefore);
  };
}

function open(state: ProgramState, fileText: string): OpenProblem[] {
  const opened = openProjectFile(fileText, state.setup);
  state.project = opened.project;
  state.undoSteps = [];
  state.redoSteps = [];
  state.isRunGroupOpen = false;
  state.shared = undefined;
  state.setup.send('program.opened', { id: opened.project.id, problems: opened.problems });
  return opened.problems;
}

function merge(state: ProgramState, fileText: string, place: PasteSetup): OpenProblem[] {
  const merged = mergeProjectFile(fileText, state.project, state.setup, place);
  applyNewStep(state, merged.step);
  state.setup.send('program.merged', { problems: merged.problems });
  return merged.problems;
}

function changeSetup(state: ProgramState, newSetup: ProgramSetup): void {
  // The old set's plugins stay listed, so a plugin turned off keeps its version.
  const plugins = listProjectPlugins(state.project, state.setup.plugins);
  state.project = { ...state.project, plugins };
  state.setup = newSetup;
}

// Shows the project with other people's steps in it. The title and the like are each person's own.
function showShared(state: ProgramState, project: Project): void {
  const before = state.project;
  const { title, modified, app, plugins } = before;
  state.project = { ...project, title, modified, app, plugins };
  const change = describeShared(before, state.project);
  state.setup.send('program.changed', change);
}

// The old undo steps were made on other blocks, so they go.
function showAgreedText(state: ProgramState, agreedText: string): void {
  // Everyone sharing must hold the same blocks, and not everyone has the plugin that repairs one.
  const { project } = openProjectFile(agreedText, state.setup, { canRepairPlaceholders: false });
  state.undoSteps = [];
  state.redoSteps = [];
  showShared(state, { ...project, id: state.project.id, created: state.project.created });
}

function share(state: ProgramState, options: SharingOptions): SharedProject {
  if (options.agreedText !== undefined) showAgreedText(state, options.agreedText);
  const shared = startSharing(state.project, options);
  if (shared.waiting.length > 0) showShared(state, putWaitingBack(shared, state.setup).project);
  state.shared = shared;
  return {
    seq: () => shared.seq,
    waiting: () => shared.waiting,
    receive: (steps) => {
      if (state.shared !== shared) return { dropped: 0 };
      const received = receiveSteps(shared, steps, state.setup);
      const isOnlyMine = steps.every((step) => step.isMine) && received.dropped === 0;
      if (!isOnlyMine) showShared(state, received.project);
      return { dropped: received.dropped };
    },
    dropFirstWaiting: () => {
      if (state.shared !== shared) return { dropped: 0 };
      const received = dropFirstStep(shared, state.setup);
      showShared(state, received.project);
      return { dropped: received.dropped };
    },
    isOn: () => state.shared === shared,
    agreedText: () => writeProjectFile(shared.agreed, state.setup),
    stop: () => {
      if (state.shared === shared) state.shared = undefined;
    },
  };
}

function firstState(setup: ProgramSetup, firstProject: Project): ProgramState {
  return { setup, project: firstProject, undoSteps: [], redoSteps: [], isRunGroupOpen: false };
}

function makeHistoryChecks(state: ProgramState): Pick<Program, 'canUndo' | 'canRedo'> {
  return {
    canUndo: () => state.undoSteps.length > 0,
    canRedo: () => state.redoSteps.length > 0,
  };
}

export function createProgram(setup: ProgramSetup, firstProject: Project): Program {
  const state = firstState(setup, firstProject);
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
    ...makeHistoryChecks(state),
    open: (fileText) => open(state, fileText),
    check: (fileText) => openProjectFile(fileText, state.setup),
    merge: (fileText, place) => merge(state, fileText, place),
    save: () => writeProjectFile(state.project, state.setup),
    setTitle: (title) => {
      state.project = { ...state.project, title };
      state.setup.send('program.titleChanged', { title });
    },
    // Changed in place: views compare project objects, and the time is not something they show.
    setModified: (modified) => {
      state.project.modified = modified;
    },
    setAppVersion: (appVersion) => {
      state.project.app = appVersion;
    },
    changeSetup: (newSetup) => {
      changeSetup(state, newSetup);
    },
    startVisit: (label) => startVisit(state, label),
    closeRunGroup: () => {
      state.isRunGroupOpen = false;
    },
    share: (options) => share(state, options),
    isShared: () => state.shared !== undefined,
  };
}
