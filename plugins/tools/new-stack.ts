import { newStacksStep } from '@rbs/plugin-api';
import type { BlockId, EditStep, NewBlock, Project } from '@rbs/plugin-api';

// Ids only need to be new in this project; this start shows which plugin wrote them.
const ID_START = 'tool';

/** One edit step that adds each list of blocks as a new stack, side by side: one tool action is one undo. */
export function addStacksStep(
  project: Project,
  stacks: readonly (readonly NewBlock[])[],
  label: string,
  toolBlock?: BlockId,
): EditStep {
  return newStacksStep(project, { label, idStart: ID_START, stacks, beside: toolBlock });
}

/** One edit step that adds the blocks as one new stack. */
export function addStackStep(
  project: Project,
  blocks: readonly NewBlock[],
  label: string,
  toolBlock?: BlockId,
): EditStep {
  return addStacksStep(project, [blocks], label, toolBlock);
}

/** One edit step that adds a `logic.action` named after the word, holding the blocks, as a new stack. */
export function addActionStep(
  project: Project,
  { word, blocks }: { word: string; blocks: readonly NewBlock[] },
  label: string,
  toolBlock?: BlockId,
): EditStep {
  const action: NewBlock = {
    name: 'logic.action',
    slots: { name: word },
    uniqueSlot: 'name',
    inside: { do: [...blocks] },
  };
  return addStacksStep(project, [[action]], label, toolBlock);
}
