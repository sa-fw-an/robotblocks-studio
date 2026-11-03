import type { Position, Project, Stack } from '@rbs/plugin-api';
import { openProjectFile } from './open-project-file';
import { addProjectStep } from './paste-fragment';
import type { Paste, PasteSetup } from './paste-fragment';
import type { ProgramSetup } from './program-setup';

// The top-left corner of all the stacks, so the merged blocks keep their layout to the right of `at`.
function topLeftOf(stacks: readonly Stack[]): Position {
  if (stacks.length === 0) return { x: 0, y: 0 };
  return {
    x: Math.min(...stacks.map((stack) => stack.x)),
    y: Math.min(...stacks.map((stack) => stack.y)),
  };
}

/** Turns another project's file text into one edit step adding all its blocks and files, after the same open check as opening it. Its settings and plugin data stay behind (05 §11). */
export function mergeProjectFile(
  text: string,
  target: Project,
  setup: ProgramSetup,
  merge: PasteSetup,
): Paste {
  const opened = openProjectFile(text, setup);
  const from = topLeftOf(opened.project.stacks);
  return addProjectStep(opened, target, merge, { from, way: 'merge', setup });
}
