import { firstFreeName, nameKey } from '@rbs/plugin-api';
import type { BlockId, Incoming, IncomingSlot, Project, SlotDefinition } from '@rbs/plugin-api';

/** One slot holding a name of some kind, like a variable name, in any plugin's block. */
export type NameSlot = { block: BlockId; blockName: string; slot: string; name: string };

/** Whether a slot holds a name of this kind, like `logic.action`. */
export function isNameSlotOf(slot: SlotDefinition, kind: string): boolean {
  if (slot.type !== 'name' || slot.options === undefined) return false;
  return 'kind' in slot.options && slot.options.kind === kind;
}

/** Every slot in the project holding a name of this kind, like `logic.action`, read through each block's definition. */
export function findNameSlots(
  project: Project,
  findBlock: Incoming['findBlock'],
  kind: string,
): NameSlot[] {
  return Object.entries(project.blocks).flatMap(([id, block]) => {
    const slots = Object.entries(findBlock(block.name)?.slots ?? {});
    return slots.flatMap(([slotName, slot]) => {
      const value = block.slots?.[slotName] ?? slot.default;
      if (!isNameSlotOf(slot, kind) || typeof value !== 'string') return [];
      return [{ block: id, blockName: block.name, slot: slotName, name: value }];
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
