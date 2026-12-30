import type { BlockDefinition } from './blocks';
import type { Change, EditStep } from './edit-steps';
import { firstFreeName, followRenames } from './incoming';
import type { BlockId, Project, ProjectBlock } from './project';

/** An edit step about to be made, and the project before it, for a plugin's `addToStep`. Change nothing in them. */
export type ComingStep = {
  step: EditStep;
  project: Project;
  findBlock: (fullName: string) => BlockDefinition | undefined;
};

/** Blocks that make something named by one of their slots, which slots of `slotType` pick by the text `nameOf` gives. */
export type NamingBlocks = {
  block: string;
  slot: string;
  slotType: string;
  nameOf: (block: ProjectBlock) => string;
};

type SlotChange = Extract<Change, { kind: 'setSlot' }>;

function namesOfOthers(project: Project, naming: NamingBlocks, renamed: BlockId): Set<string> {
  const others = Object.entries(project.blocks).filter(
    ([id, block]) => id !== renamed && block.name === naming.block,
  );
  return new Set(others.map(([, block]) => naming.nameOf(block)));
}

// The changes that go with one block's new name: a free one when another block has it, and the new name in each slot that picked the old one.
function changesForNewName(
  { project, findBlock }: ComingStep,
  naming: NamingBlocks,
  change: SlotChange,
  typed: string,
): Change[] {
  const block = project.blocks[change.id];
  if (block?.name !== naming.block) return [];
  const madeWith = (name: string) =>
    naming.nameOf({ ...block, slots: { ...block.slots, [naming.slot]: name } });
  const old = naming.nameOf(block);
  if (madeWith(typed) === old) return [];
  const others = namesOfOthers(project, naming, change.id);
  const free = firstFreeName(typed.trim(), (name) => others.has(madeWith(name)));
  const changes: Change[] =
    free === typed.trim() ? [] : [{ ...change, before: typed, after: free }];
  // Another block still makes the old name, so what picked it goes on playing that one.
  if (others.has(old)) return changes;
  const renames = new Map([[old, madeWith(free)]]);
  const picks = followRenames({ incoming: project, findBlock }, naming.slotType, renames);
  for (const { block: id, slot, value } of picks) {
    const before = project.blocks[id]?.slots?.[slot];
    changes.push({ kind: 'setSlot', id, slot, before, after: value });
  }
  return changes;
}

/** The changes that go with the new names typed in a step, so what picked an old name follows it. */
export function changesForNewNames(coming: ComingStep, naming: NamingBlocks): Change[] {
  return coming.step.changes.flatMap((change) => {
    if (change.kind !== 'setSlot' || change.slot !== naming.slot) return [];
    if (typeof change.after !== 'string') return [];
    return changesForNewName(coming, naming, change, change.after);
  });
}
