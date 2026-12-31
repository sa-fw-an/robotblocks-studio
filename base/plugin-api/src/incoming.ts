import type { BlockDefinition } from './blocks';
import type { PlainValue } from './plain-value';
import type { BlockId, Project, ProjectSlotValue } from './project';
import { findTypedText } from './typed-text';

/** A paste adds blocks inside this project, like paste, duplicate or restore; a merge joins another whole project. */
export type IncomingWay = 'paste' | 'merge';

/** Blocks about to come into the project, for a plugin's `adjustIncoming`. Read both projects; change nothing in them. */
export type Incoming = {
  way: IncomingWay;
  // The project now.
  project: Project;
  // The pasted fragment or the merged project, after the open check, with its own ids.
  incoming: Project;
  // Each incoming file's id and its id in the project: a new one, or the same file's id when the project has it.
  // The base moves `{ asset }` slot values over; a plugin moves anything else of its own that names a file id.
  assetIds: ReadonlyMap<string, string>;
  findBlock: (fullName: string) => BlockDefinition | undefined;
};

/** One new slot value for an incoming block, by its id in `incoming`. */
export type IncomingSlot = { block: BlockId; slot: string; value: ProjectSlotValue };

/** What a plugin changes before the blocks come in: incoming slot values, and its own plugin data for the project. */
export type IncomingChanges = {
  slots?: readonly IncomingSlot[];
  // Left out, the plugin's data stays as it is.
  pluginData?: PlainValue;
};

/** The word if it is free, else the word with the first free number after it, like `go1`, `go2`. */
export function firstFreeName(word: string, isTaken: (name: string) => boolean): string {
  let name = word;
  for (let number = 1; isTaken(name); number++) name = `${word}${String(number)}`;
  return name;
}

/** Every slot of this slot type in `incoming` whose text has a new one in `renames`, set to the new text. Text in a plain text block plugged into the slot changes there. */
export function followRenames(
  { incoming, findBlock }: Pick<Incoming, 'incoming' | 'findBlock'>,
  slotType: string,
  renames: ReadonlyMap<string, string>,
): IncomingSlot[] {
  return Object.entries(incoming.blocks).flatMap(([id, block]) => {
    const slots = Object.entries(findBlock(block.name)?.slots ?? {});
    return slots.flatMap(([slotName, slot]) => {
      if (slot.type !== slotType) return [];
      const typed = findTypedText(incoming, findBlock, id, slotName);
      const newText = typed === undefined ? undefined : renames.get(typed.text);
      if (typed === undefined || newText === undefined) return [];
      return [{ block: typed.block, slot: typed.slot, value: newText }];
    });
  });
}
