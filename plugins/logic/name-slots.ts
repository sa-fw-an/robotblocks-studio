import { findTypedText, firstFreeName, nameKey } from '@rbs/plugin-api';
import type { BlockId, Incoming, IncomingSlot, Project, SlotDefinition } from '@rbs/plugin-api';

/** One slot a name of some kind is typed in, like a variable name: a block's own, or that of the text block plugged into it. */
export type NameSlot = {
  block: BlockId;
  blockName: string | undefined;
  slot: string;
  name: string;
};

function isNameSlotOf(slot: SlotDefinition, kind: string): boolean {
  if (slot.type !== 'name' || slot.options === undefined) return false;
  return 'kind' in slot.options && slot.options.kind === kind;
}

/** Every slot in the project where someone typed a name of this kind, like `logic.action`, read through each block's definition. */
export function findNameSlots(
  project: Project,
  findBlock: Incoming['findBlock'],
  kind: string,
): NameSlot[] {
  return Object.entries(project.blocks).flatMap(([id, block]) => {
    const slots = Object.entries(findBlock(block.name)?.slots ?? {});
    return slots.flatMap(([slotName, slot]) => {
      if (!isNameSlotOf(slot, kind)) return [];
      const typed = findTypedText(project, findBlock, id, slotName);
      if (typed === undefined) return [];
      const blockName = project.blocks[typed.block]?.name;
      return [{ block: typed.block, blockName, slot: typed.slot, name: typed.text }];
    });
  });
}

/** The name keys of these slots. Names match after trimming and lowercase, as at run time. */
export function keysOf(slots: readonly NameSlot[]): Set<string> {
  return new Set(slots.map((slot) => nameKey(slot.name)));
}

/** A new name for each clashing key, like `action1`: free among the taken names and each other. The word keeps its incoming spelling. */
export function renameKeys(
  clashing: ReadonlySet<string>,
  incomingNames: readonly string[],
  takenNames: readonly string[],
): Map<string, string> {
  const taken = new Set(takenNames.map(nameKey));
  const renames = new Map<string, string>();
  for (const key of clashing) {
    const word = incomingNames.find((name) => nameKey(name) === key)?.trim() ?? key;
    const newName = firstFreeName(word, (name) => taken.has(nameKey(name)));
    taken.add(nameKey(newName));
    renames.set(key, newName);
  }
  return renames;
}

/** The names these slots hold. */
export function namesOf(slots: readonly NameSlot[]): string[] {
  return slots.map((slot) => slot.name);
}

/** The incoming slots whose name has a new one, with that new name. */
export function renamedSlots(
  incoming: readonly NameSlot[],
  renames: ReadonlyMap<string, string>,
): IncomingSlot[] {
  return incoming.flatMap((slot) => {
    const newName = renames.get(nameKey(slot.name));
    return newName === undefined ? [] : [{ block: slot.block, slot: slot.slot, value: newName }];
  });
}
