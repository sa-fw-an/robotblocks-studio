import type { Change, EditStep, Project } from '@rbs/plugin-api';
import { applyChange } from './apply-change';
import { checkBlockCount, countBlocks } from './block-limit';
import { checkProjectRules } from './project-rules';
import type { ProgramSetup } from './program-setup';
import { isSameValue } from './same-value';

// Copies only the outer lists. Each change swaps in its own copy of a block or stack it changes,
// so the project before the step stays as it was and untouched blocks are shared, not copied.
export function copyOuterLists(project: Project): Project {
  return {
    ...project,
    blocks: { ...project.blocks },
    stacks: [...project.stacks],
    pluginData: { ...project.pluginData },
    assets: [...project.assets],
  };
}

/** Throws when the project after a step breaks a rule. */
export function checkProject(project: Project, step: EditStep, setup: ProgramSetup): void {
  if (step.changes.some((change) => change.kind === 'addBlock')) {
    checkBlockCount(countBlocks(project));
  }
  checkProjectRules(project, setup);
}

/** The project after one edit step. All or nothing: the changes go on a copy, used only if every rule still holds. */
export function applyStep(project: Project, step: EditStep, setup: ProgramSetup): Project {
  const copy = copyOuterLists(project);
  for (const change of step.changes) applyChange(copy, change, setup);
  checkProject(copy, step, setup);
  return copy;
}

type BeforeAndAfterChange = Extract<
  Change,
  {
    kind: 'setLink' | 'setSlot' | 'setCollapsed' | 'moveStack' | 'setPluginData' | 'setSetting';
  }
>;

function swapBeforeAndAfter(change: BeforeAndAfterChange): Change {
  switch (change.kind) {
    case 'setLink':
      return { ...change, before: change.after, after: change.before };
    case 'setSlot':
      return { ...change, before: change.after, after: change.before };
    case 'setCollapsed':
      return { ...change, before: change.after, after: change.before };
    case 'moveStack':
      return { ...change, before: change.after, after: change.before };
    case 'setPluginData':
      return { ...change, before: change.after, after: change.before };
    case 'setSetting':
      return { ...change, before: change.after, after: change.before };
  }
}

function reverseChange(change: Change): Change {
  switch (change.kind) {
    case 'addBlock':
      return { ...change, kind: 'removeBlock' };
    case 'removeBlock':
      return { ...change, kind: 'addBlock' };
    case 'addStack':
      return { ...change, kind: 'removeStack' };
    case 'removeStack':
      return { ...change, kind: 'addStack' };
    case 'addAsset':
      return { ...change, kind: 'removeAsset' };
    case 'removeAsset':
      return { ...change, kind: 'addAsset' };
    default:
      return swapBeforeAndAfter(change);
  }
}

// Undo walks the changes backwards, each one reversed.
export function reverseStep(step: EditStep): EditStep {
  return { ...step, changes: step.changes.toReversed().map(reverseChange) };
}

function isNoChange(change: Change): boolean {
  switch (change.kind) {
    case 'setLink':
    case 'setSlot':
    case 'setCollapsed':
    case 'moveStack':
    case 'setPluginData':
    case 'setSetting':
      return isSameValue(change.before, change.after);
    default:
      return false;
  }
}

// A step that sets things to what they already are is dropped.
export function isEmptyStep(step: EditStep): boolean {
  return step.changes.every(isNoChange);
}
