import type { Change } from './edit-steps';
import type { Project } from './project';

/** The changes that take away every stack and block of a project, for an edit step that puts new ones in their place. */
export function clearProjectChanges(project: Project): Change[] {
  // Last stack first, so each index is still right when it is used.
  const changes: Change[] = project.stacks.toReversed().map((stack, reversedIndex) => ({
    kind: 'removeStack',
    index: project.stacks.length - 1 - reversedIndex,
    stack,
  }));
  for (const [id, block] of Object.entries(project.blocks)) {
    changes.push({ kind: 'removeBlock', id, block });
  }
  return changes;
}
