import type { Project } from '@rbs/plugin-api';
import { ProjectFileError } from './read-project-file';

// The most blocks a project may hold.
const MAX_PROJECT_BLOCKS = 50_000;

/** Throws `tooManyBlocks` when a project would hold more blocks than it may. */
export function checkBlockCount(blockCount: number): void {
  if (blockCount > MAX_PROJECT_BLOCKS) throw new ProjectFileError('tooManyBlocks');
}

/** How many blocks the project holds. */
export function countBlocks(project: Project): number {
  return Object.keys(project.blocks).length;
}
