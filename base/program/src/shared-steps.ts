// Adapted from ProseMirror's prosemirror-collab, MIT, see NOTICE.md.
import type { EditStep, NumberedStep, Project, WaitingStep } from '@rbs/plugin-api';
import { applyStep } from './apply-step';
import { tryFitStep } from './fit-step';
import type { ProgramSetup } from './program-setup';
import { readSharedStep } from './read-shared-step';

/** What the Program keeps while the project is shared. */
export type SharedState = {
  // How many numbered steps `agreed` has.
  seq: number;
  // The project after every numbered step, the same in every app.
  agreed: Project;
  waiting: WaitingStep[];
  // Counts the steps made here, to give each its id.
  madeCount: number;
  onWaiting: () => void;
};

/** Shares a project that already has the first `seq` numbered steps. */
export function startSharing(project: Project, seq: number, onWaiting: () => void): SharedState {
  return { seq, agreed: project, waiting: [], madeCount: 0, onWaiting };
}

/** Keeps a step made here until it is numbered. Does nothing while the project isn't shared. */
export function addWaiting(shared: SharedState | undefined, step: EditStep): void {
  if (shared === undefined) return;
  shared.madeCount += 1;
  shared.waiting = [...shared.waiting, { id: `s${String(shared.madeCount)}`, step }];
  shared.onWaiting();
}

type Received = { project: Project; dropped: number };

// Puts the waiting steps back on top of the agreed project. One that no longer fits is dropped.
function putWaitingBack(shared: SharedState, setup: ProgramSetup): Received {
  let project = shared.agreed;
  const kept: WaitingStep[] = [];
  for (const { id, step } of shared.waiting) {
    const fitted = tryFitStep(project, step, setup);
    if (fitted === undefined) continue;
    kept.push({ id, step: fitted.step });
    project = fitted.project;
  }
  const dropped = shared.waiting.length - kept.length;
  shared.waiting = kept;
  return { project, dropped };
}

// A step that doesn't fit is skipped. Every app skips the same one, so one broken step can't end the sharing.
function applyIfFits(project: Project, step: unknown, setup: ProgramSetup): Project {
  try {
    return applyStep(project, readSharedStep(step), setup);
  } catch {
    // Every check throws a plain Error, and all of them mean the same here: the step doesn't fit.
    return project;
  }
}

/** Takes in numbered steps and gives the project to show now. */
export function receiveSteps(
  shared: SharedState,
  steps: readonly NumberedStep[],
  setup: ProgramSetup,
): Received {
  for (const { step } of steps) shared.agreed = applyIfFits(shared.agreed, step, setup);
  const mine = steps.filter((step) => step.isMine).length;
  shared.seq += steps.length;
  shared.waiting = shared.waiting.slice(mine);
  return putWaitingBack(shared, setup);
}

/** Drops the oldest waiting step, and gives the project to show now. */
export function dropFirstStep(shared: SharedState, setup: ProgramSetup): Received {
  shared.waiting = shared.waiting.slice(1);
  return putWaitingBack(shared, setup);
}
