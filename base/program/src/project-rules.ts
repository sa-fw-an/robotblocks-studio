import { ownField } from '@rbs/plugin-api';
import type { BlockDefinition, BlockId, Project } from '@rbs/plugin-api';
import { listLinks, markStack } from './links';
import type { Link } from './links';
import type { OpenProblem } from './open-report';
import { makeDefinitionFinder } from './placeholders';
import type { DefinitionFinder } from './placeholders';
import type { ProgramSetup } from './program-setup';

const SLOT_SHAPES: readonly string[] = ['value', 'yes-no'];

type ShapeProblem = Extract<
  OpenProblem,
  { kind: 'startOrEndWithNext' | 'startNotAtTop' | 'wrongPlace' }
>;

// The shape rules: each mouth and slot holds the right kind of block. Placeholders have no known shape, so they pass.
export function findShapeProblem(
  parentId: BlockId,
  parent: BlockDefinition | undefined,
  link: Link,
  child: BlockDefinition | undefined,
): ShapeProblem | undefined {
  const isStartOrEnd = parent?.shape === 'start' || parent?.shape === 'end';
  if (link.spot.kind === 'next' && isStartOrEnd) {
    return { kind: 'startOrEndWithNext', block: parentId };
  }
  if (child === undefined) return undefined;
  if (child.shape === 'start') return { kind: 'startNotAtTop', block: link.child };

  const isSlot = link.spot.kind === 'slot';
  if (isSlot === SLOT_SHAPES.includes(child.shape)) return undefined;
  return { kind: 'wrongPlace', block: link.child };
}

function checkLink(
  project: Project,
  parentId: BlockId,
  link: Link,
  findDefinition: DefinitionFinder,
): void {
  const parent = project.blocks[parentId];
  const child = ownField(project.blocks, link.child);
  if (parent === undefined || child === undefined) {
    throw new Error(`Block ${parentId} links to missing block ${link.child}`);
  }
  const parentDefinition = findDefinition(parent);
  const childDefinition = findDefinition(child);
  const problem = findShapeProblem(parentId, parentDefinition, link, childDefinition);
  if (problem !== undefined) {
    throw new Error(`Block ${problem.block} breaks a rule: ${problem.kind}`);
  }
}

function findParents(project: Project, setup: ProgramSetup): Set<BlockId> {
  const findDefinition = makeDefinitionFinder(project, setup);
  const hasParent = new Set<BlockId>();
  for (const [parentId, parent] of Object.entries(project.blocks)) {
    for (const link of listLinks(parent)) {
      checkLink(project, parentId, link, findDefinition);
      if (hasParent.has(link.child)) throw new Error(`Block ${link.child} has two parents`);
      hasParent.add(link.child);
    }
  }
  return hasParent;
}

function checkStackTops(project: Project, hasParent: Set<BlockId>): void {
  const tops = new Set<BlockId>();
  for (const { top } of project.stacks) {
    if (ownField(project.blocks, top) === undefined) throw new Error(`Stack top ${top} is missing`);
    if (hasParent.has(top)) throw new Error(`Stack top ${top} also has a parent`);
    if (tops.has(top)) throw new Error(`Block ${top} is the top of two stacks`);
    tops.add(top);
  }
}

// With one parent each, a block no stack reaches is either loose or part of a loop.
function checkEveryBlockIsInAStack(project: Project): void {
  const reached = new Set<BlockId>();
  for (const stack of project.stacks) markStack(project, stack.top, reached);
  const lostId = Object.keys(project.blocks).find((id) => !reached.has(id));
  if (lostId !== undefined) throw new Error(`Block ${lostId} is not in any stack, or is in a loop`);
}

// Every rule a project must keep. Throws a plain Error naming the first broken rule.
export function checkProjectRules(project: Project, setup: ProgramSetup): void {
  const hasParent = findParents(project, setup);
  checkStackTops(project, hasParent);
  checkEveryBlockIsInAStack(project);
}
