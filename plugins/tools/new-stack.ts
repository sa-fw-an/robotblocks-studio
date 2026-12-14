import type { BlockId, Change, EditStep, Project, ProjectBlock } from '@rbs/plugin-api';
import type { NewBlock } from './services';

const ID_START = 'tool';
// Room between the new stack and the rightmost stack, since tools don't know how wide blocks are.
const STACK_GAP_X = 320;
const FIRST_STACK = { x: 40, y: 40 };

// Ids only need to be unique in this project, so a counter that skips taken ids is enough.
function makeIdMaker(project: Project): () => BlockId {
  let number = 0;
  return () => {
    do number += 1;
    while (project.blocks[`${ID_START}${number}`] !== undefined);
    return `${ID_START}${number}`;
  };
}

// Adds the chain's blocks to `changes`, each with its links already set, and gives back the top's id.
function addChain(
  chain: readonly NewBlock[],
  makeId: () => BlockId,
  changes: Change[],
): BlockId | undefined {
  const ids = chain.map(() => makeId());
  chain.forEach((newBlock, index) => {
    const block: ProjectBlock = { name: newBlock.name };
    if (newBlock.slots !== undefined) block.slots = newBlock.slots;
    const next = ids[index + 1];
    if (next !== undefined) block.next = next;
    for (const [mouth, inside] of Object.entries(newBlock.inside ?? {})) {
      const mouthTop = addChain(inside, makeId, changes);
      if (mouthTop !== undefined) block.inside = { ...block.inside, [mouth]: mouthTop };
    }
    for (const [slot, plugged] of Object.entries(newBlock.plugged ?? {})) {
      const pluggedId = addChain([plugged], makeId, changes);
      if (pluggedId !== undefined) block.slots = { ...block.slots, [slot]: { block: pluggedId } };
    }
    changes.push({ kind: 'addBlock', id: ids[index] ?? '', block });
  });
  return ids[0];
}

function placeBesideOthers(project: Project): { x: number; y: number } {
  if (project.stacks.length === 0) return FIRST_STACK;
  const rightmost = Math.max(...project.stacks.map((stack) => stack.x));
  const highest = Math.min(...project.stacks.map((stack) => stack.y));
  return { x: rightmost + STACK_GAP_X, y: highest };
}

/** One edit step that adds each list of blocks as a new stack, side by side: one tool action is one undo. */
export function addStacksStep(
  project: Project,
  stacks: readonly (readonly NewBlock[])[],
  label: string,
): EditStep {
  const changes: Change[] = [];
  const makeId = makeIdMaker(project);
  const place = placeBesideOthers(project);
  const tops = stacks.map((blocks, index) => {
    const top = addChain(blocks, makeId, changes);
    if (top === undefined) throw new Error('A tool wrote an empty stack');
    const stack = { top, x: place.x + index * STACK_GAP_X, y: place.y };
    changes.push({ kind: 'addStack', index: project.stacks.length + index, stack });
    return top;
  });
  return { label, source: 'tool', changes, focus: tops };
}

/** One edit step that adds the blocks as one new stack. */
export function addStackStep(
  project: Project,
  blocks: readonly NewBlock[],
  label: string,
): EditStep {
  return addStacksStep(project, [blocks], label);
}
