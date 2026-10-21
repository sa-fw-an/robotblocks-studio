import type { BlockId, Project, Stack } from '@rbs/plugin-api';
import { sortedBlocks } from './block-order';
import { cutLink, makeOwnStack } from './cut-link';
import { listLinks } from './links';
import type { OpenProblem } from './open-report';
import { findDefinition } from './placeholders';
import type { ProgramSetup } from './program-setup';
import { findShapeProblem } from './project-rules';

function removeBrokenLinks(project: Project, setup: ProgramSetup): OpenProblem[] {
  const problems: OpenProblem[] = [];
  for (const [id, block] of sortedBlocks(project)) {
    for (const link of listLinks(block)) {
      if (project.blocks[link.child] !== undefined) continue;
      cutLink(project, block, link.spot, setup);
      problems.push({ kind: 'brokenLink', block: id });
    }
  }
  return problems;
}

function removeBadStacks(project: Project): OpenProblem[] {
  const problems: OpenProblem[] = [];
  const keptStacks: Stack[] = [];
  for (const stack of project.stacks) {
    if (project.blocks[stack.top] === undefined) {
      problems.push({ kind: 'brokenLink', block: stack.top });
    } else if (keptStacks.some((kept) => kept.top === stack.top)) {
      problems.push({ kind: 'twoParents', block: stack.top });
    } else {
      keptStacks.push(stack);
    }
  }
  project.stacks = keptStacks;
  return problems;
}

// Being a stack top counts as the first parent; after that, blocks are walked in id order.
function removeSecondParents(project: Project, setup: ProgramSetup): OpenProblem[] {
  const problems: OpenProblem[] = [];
  const hasParent = new Set<BlockId>(project.stacks.map((stack) => stack.top));
  for (const [, block] of sortedBlocks(project)) {
    for (const link of listLinks(block)) {
      if (!hasParent.has(link.child)) {
        hasParent.add(link.child);
        continue;
      }
      cutLink(project, block, link.spot, setup);
      problems.push({ kind: 'twoParents', block: link.child });
    }
  }
  return problems;
}

function detachMisplacedBlocks(project: Project, setup: ProgramSetup): OpenProblem[] {
  const problems: OpenProblem[] = [];
  for (const [id, block] of sortedBlocks(project)) {
    const definition = findDefinition(project, block, setup);
    for (const link of listLinks(block)) {
      const child = project.blocks[link.child];
      const childDefinition =
        child === undefined ? undefined : findDefinition(project, child, setup);
      const problem = findShapeProblem(id, definition, link, childDefinition);
      if (problem === undefined) continue;
      cutLink(project, block, link.spot, setup);
      makeOwnStack(project, link.child);
      problems.push(problem);
    }
  }
  return problems;
}

// The link repairs of 05 §6, in an order where each one can trust the ones before it.
export function repairLinks(project: Project, setup: ProgramSetup): OpenProblem[] {
  const brokenLinks = removeBrokenLinks(project, setup);
  const badStacks = removeBadStacks(project);
  const secondParents = removeSecondParents(project, setup);
  const misplacedBlocks = detachMisplacedBlocks(project, setup);
  return [...brokenLinks, ...badStacks, ...secondParents, ...misplacedBlocks];
}
