import type { Project } from '@rbs/plugin-api';

// A stack saved collapsed would show one block and hide the rest, so all are drawn unfolded.
function unfolded(blocks: Project['blocks']): Project['blocks'] {
  const open: Project['blocks'] = {};
  for (const [id, block] of Object.entries(blocks)) open[id] = { ...block, collapsed: false };
  return open;
}

/** The project with only its topmost stack, moved to the picture's corner, so its blocks are big enough to read. */
export function topStackOnly(project: Project): Project {
  const [top] = [...project.stacks].sort((first, second) => first.y - second.y);
  if (top === undefined) return project;
  return { ...project, blocks: unfolded(project.blocks), stacks: [{ ...top, x: 0, y: 0 }] };
}
