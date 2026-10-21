import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import { sortedBlocks } from './block-order';
import { cutLink, makeOwnStack } from './cut-link';
import { listLinks, markStack } from './links';
import type { LinkSpot } from './links';
import type { OpenProblem } from './open-report';
import type { ProgramSetup } from './program-setup';

type ParentLink = { parentId: BlockId; parent: ProjectBlock; spot: LinkSpot; child: BlockId };

// Call only after every block has at most one parent.
function findParentLinks(project: Project): Map<BlockId, ParentLink> {
  const parentLinks = new Map<BlockId, ParentLink>();
  for (const [parentId, parent] of Object.entries(project.blocks)) {
    for (const link of listLinks(parent)) {
      parentLinks.set(link.child, { parentId, parent, spot: link.spot, child: link.child });
    }
  }
  return parentLinks;
}

// Walks up the parents until a block comes round again. The link into it closes the loop.
function findLoopLink(
  start: BlockId,
  parentLinks: Map<BlockId, ParentLink>,
): ParentLink | undefined {
  const seen = new Set<BlockId>();
  let link = parentLinks.get(start);
  while (link !== undefined && !seen.has(link.child)) {
    seen.add(link.child);
    link = parentLinks.get(link.parentId);
  }
  return link;
}

// A loose block, or the top of a loose group, becomes its own stack (05 §6).
function rescueBlocksWithNoParent(
  project: Project,
  reached: Set<BlockId>,
  parentLinks: Map<BlockId, ParentLink>,
): OpenProblem[] {
  const problems: OpenProblem[] = [];
  for (const [id] of sortedBlocks(project)) {
    if (reached.has(id) || parentLinks.has(id)) continue;
    makeOwnStack(project, id);
    markStack(project, id, reached);
    problems.push({ kind: 'noParent', block: id });
  }
  return problems;
}

// What is still not reached now hangs from a loop. Each loop is cut and becomes its own stack (05 §6).
function breakLoops(
  project: Project,
  reached: Set<BlockId>,
  parentLinks: Map<BlockId, ParentLink>,
  setup: ProgramSetup,
): OpenProblem[] {
  const problems: OpenProblem[] = [];
  for (const [id] of sortedBlocks(project)) {
    if (reached.has(id)) continue;
    const loopLink = findLoopLink(id, parentLinks);
    if (loopLink === undefined) continue;
    cutLink(project, loopLink.parent, loopLink.spot, setup);
    makeOwnStack(project, loopLink.child);
    markStack(project, loopLink.child, reached);
    problems.push({ kind: 'loop', block: loopLink.child });
  }
  return problems;
}

// Makes sure every block is in a stack. Call after `repairLinks`.
export function repairLooseBlocks(project: Project, setup: ProgramSetup): OpenProblem[] {
  const reached = new Set<BlockId>();
  for (const stack of project.stacks) markStack(project, stack.top, reached);
  const parentLinks = findParentLinks(project);
  const noParent = rescueBlocksWithNoParent(project, reached, parentLinks);
  const loops = breakLoops(project, reached, parentLinks, setup);
  return [...noParent, ...loops];
}
