import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';

// Not localeCompare: the order must be the same on every computer (05 §7.4).
export function compareText(first: string, second: string): number {
  if (first === second) return 0;
  return first < second ? -1 : 1;
}

// Repairs walk blocks by id, so the same file is always repaired the same way.
export function sortedBlocks(project: Project): [BlockId, ProjectBlock][] {
  return Object.entries(project.blocks).toSorted(([firstId], [secondId]) =>
    compareText(firstId, secondId),
  );
}
