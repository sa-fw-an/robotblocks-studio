import { ownField } from '@rbs/plugin-api';
import type { Change, EditStep, Project } from '@rbs/plugin-api';
import { applyChange } from './apply-change';
import { checkProject, copyOuterLists } from './apply-step';
import { joinPluginData } from './join-plugin-data';
import type { ProgramSetup } from './program-setup';

type PluginDataChange = Extract<Change, { kind: 'setPluginData' }>;

/** A step as it fits the project now, and the project after it. */
export type FittedStep = { step: EditStep; project: Project };

// Two people may change different parts of one plugin's data at once, like two sliders of a tool.
function fitPluginData(project: Project, change: PluginDataChange): Change {
  const now = ownField(project.pluginData, change.plugin);
  const joined = joinPluginData(now, change.before, change.after);
  if (joined === undefined) return change;
  const { kind, plugin } = change;
  return {
    kind,
    plugin,
    ...(now === undefined ? {} : { before: now }),
    ...(joined.value === undefined ? {} : { after: joined.value }),
  };
}

// Someone else's step may have moved a stack, or shifted its place in the list.
function fitChange(project: Project, change: Change): Change {
  if (change.kind === 'addStack') {
    return { ...change, index: Math.min(change.index, project.stacks.length) };
  }
  if (change.kind === 'setPluginData') return fitPluginData(project, change);
  if (change.kind === 'removeStack') {
    const index = project.stacks.findIndex((stack) => stack.top === change.stack.top);
    const stack = project.stacks[index];
    return stack === undefined ? change : { ...change, index, stack };
  }
  return change;
}

/** Fits a step to a project that others may have changed since it was made. Throws when it no longer fits. */
export function fitStep(project: Project, step: EditStep, setup: ProgramSetup): FittedStep {
  const copy = copyOuterLists(project);
  const changes = step.changes.map((change) => {
    const fitted = fitChange(copy, change);
    applyChange(copy, fitted, setup);
    return fitted;
  });
  checkProject(copy, step, setup);
  return { step: { ...step, changes }, project: copy };
}

/** Like `fitStep`, but undefined when the step no longer fits. */
export function tryFitStep(
  project: Project,
  step: EditStep,
  setup: ProgramSetup,
): FittedStep | undefined {
  try {
    return fitStep(project, step, setup);
  } catch {
    // Every check throws a plain Error, and all of them mean the same here: the step doesn't fit.
    return undefined;
  }
}
