import { ownField } from '@rbs/plugin-api';
import type { BlockId, Project, Stack } from '@rbs/plugin-api';
import { sortedBlocks } from './block-order';
import { cutLink, makeOwnStacks } from './cut-link';
import { listLinks } from './links';
import type { OpenProblem } from './open-report';
import { makeDefinitionFinder } from './placeholders';
import type { ProgramSetup } from './program-setup';
import { findShapeProblem } from './project-rules';

function removeBrokenLinks(project: Project): OpenProblem[] {
  const problems: OpenProblem[] = [];
  for (const [id, block] of sortedBlocks(project)) {
    for (const link of listLinks(block)) {
      if (ownField(project.blocks, link.child) !== undefined) continue;
      cutLink(block, link.spot);
      problems.push({ kind: 'brokenLink', block: id });
    }
  }
  return problems;
}

function removeBadStacks(project: Project): OpenProblem[] {
  const problems: OpenProblem[] = [];
  const keptStacks: Stack[] = [];
  const keptTops = new Set<BlockId>();
  for (const stack of project.stacks) {
    if (ownField(project.blocks, stack.top) === undefined) {
      problems.push({ kind: 'brokenLink', block: stack.top });
    } else if (keptTops.has(stack.top)) {
      problems.push({ kind: 'twoParents', block: stack.top });
    } else {
      keptStacks.push(stack);
      keptTops.add(stack.top);
    }
  }
  project.stacks = keptStacks;
  return problems;
}

// Being a stack top counts as the first parent; after that, blocks are walked in id order.
function removeSecondParents(project: Project): OpenProblem[] {
  const problems: OpenProblem[] = [];
  const hasParent = new Set<BlockId>(project.stacks.map((stack) => stack.top));
  for (const [, block] of sortedBlocks(project)) {
    for (const link of listLinks(block)) {
      if (!hasParent.has(link.child)) {
        hasParent.add(link.child);
        continue;
      }
      cutLink(block, link.spot);
      problems.push({ kind: 'twoParents', block: link.child });
    }
  }
  return problems;
}

function detachMisplacedBlocks(project: Project, setup: ProgramSetup): OpenProblem[] {
  const findDefinition = makeDefinitionFinder(project, setup);
  const problems: OpenProblem[] = [];
  const detached: BlockId[] = [];
  for (const [id, block] of sortedBlocks(project)) {
    const definition = findDefinition(block);
    for (const link of listLinks(block)) {
      const child = project.blocks[link.child];
      const childDefinition = child === undefined ? undefined : findDefinition(child);
      const problem = findShapeProblem(id, definition, link, childDefinition);
      if (problem === undefined) continue;
      cutLink(block, link.spot);
      detached.push(link.child);
      problems.push(problem);
    }
  }
  makeOwnStacks(project, detached);
  return problems;
}

// The link repairs, in an order where each one can trust the ones before it.
export function repairLinks(project: Project, setup: ProgramSetup): OpenProblem[] {
  const brokenLinks = removeBrokenLinks(project);
  const badStacks = removeBadStacks(project);
  const secondParents = removeSecondParents(project);
  const misplacedBlocks = detachMisplacedBlocks(project, setup);
  return [...brokenLinks, ...badStacks, ...secondParents, ...misplacedBlocks];
}
