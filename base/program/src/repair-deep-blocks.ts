import type { BlockId, Project } from '@rbs/plugin-api';
import { cutLink, makeOwnStacks } from './cut-link';
import { listLinks } from './links';
import type { OpenProblem } from './open-report';

// Drawing or running blocks nested about a thousand deep runs the browser out of stack.
const MOST_DEPTH = 300;

// Cuts off each block this stack nests too deep, and gives their ids back.
function cutDeepLinks(project: Project, top: BlockId): BlockId[] {
  const cut: BlockId[] = [];
  const waiting = [{ id: top, depth: 1 }];
  for (let here = waiting.pop(); here !== undefined; here = waiting.pop()) {
    const block = project.blocks[here.id];
    if (block === undefined) continue;
    for (const { spot, child } of listLinks(block)) {
      const depth = spot.kind === 'next' ? here.depth : here.depth + 1;
      if (depth <= MOST_DEPTH) {
        waiting.push({ id: child, depth });
        continue;
      }
      cutLink(block, spot);
      cut.push(child);
    }
  }
  return cut;
}

/** Moves blocks nested too deep into stacks of their own. Call after `repairLooseBlocks`, when no loops are left. */
export function repairDeepBlocks(project: Project): OpenProblem[] {
  const cut: BlockId[] = [];
  const waiting = project.stacks.map((stack) => stack.top);
  for (let top = waiting.pop(); top !== undefined; top = waiting.pop()) {
    const tooDeep = cutDeepLinks(project, top);
    cut.push(...tooDeep);
    waiting.push(...tooDeep);
  }
  makeOwnStacks(project, cut);
  return cut.map((block) => ({ kind: 'tooDeep', block }));
}
