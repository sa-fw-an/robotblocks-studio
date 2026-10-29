import { mouthsOf } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  ProjectSlotValue,
  SlotDefinition,
  ProjectBlock,
  Shape,
  SlotDefinitions,
  ValueTypeName,
} from '@rbs/plugin-api';

/** Finds a block's definition by full name, like the Kernel registry's `blocks.get`; undefined for a placeholder (05 §9). */
export type FindBlock = (fullName: string) => BlockDefinition | undefined;

/** What the editor needs to know about one block in the project: its shape, mouths, slots and what it gives. */
export type BlockForm = {
  shape: Shape;
  // The mouths that show: none while the block is collapsed (08 §4.4).
  mouths: readonly string[];
  slots: SlotDefinitions;
  // What a Value gives. A Yes/No gives yes/no; other shapes give nothing.
  gives: ValueTypeName | undefined;
  // A block whose plugin is off: it can be moved and deleted, but not edited (05 §9.1).
  isPlaceholder: boolean;
  // A plain value block, drawn as its one value; nothing plugs into it (04 §4.4).
  isPlain: boolean;
  belongsInside: readonly string[];
};

/** Whether an optional slot is hidden now: it holds its default, so it isn't drawn or read out (08 §4.2). */
export function isSlotHidden(
  definition: SlotDefinition,
  saved: ProjectSlotValue | undefined,
): boolean {
  return definition.optional === true && (saved === undefined || saved === definition.default);
}

/** Whether a block is a plain value block, drawn as its one value (04 §4.4). */
export function isPlainBlock(definition: BlockDefinition): boolean {
  return (
    (definition.shape === 'value' || definition.shape === 'yes-no') && definition.plain === true
  );
}

function givesOf(definition: BlockDefinition): ValueTypeName | undefined {
  if (definition.shape === 'value') return definition.gives;
  if (definition.shape === 'yes-no') return 'yes-no';
  return undefined;
}

// A placeholder's shape is guessed in 05 §9.1's order: mouths make a Holder, a slot makes a Value.
function guessPlaceholder(block: ProjectBlock, isInSlot: boolean): BlockForm {
  const mouths = Object.keys(block.inside ?? {});
  const shape = mouths.length > 0 ? 'holder' : isInSlot ? 'value' : 'command';
  const slots: SlotDefinitions = {};
  for (const [name, saved] of Object.entries(block.slots ?? {})) {
    slots[name] = { type: 'anything', default: Array.isArray(saved) ? [] : null };
  }
  return {
    shape,
    mouths: block.collapsed === true ? [] : mouths,
    slots,
    gives: shape === 'value' ? 'anything' : undefined,
    isPlaceholder: true,
    isPlain: false,
    belongsInside: [],
  };
}

/** Reads a project block's form from its definition, or guesses it for a placeholder (05 §9.1). */
export function readBlockForm(
  findBlock: FindBlock,
  block: ProjectBlock,
  isInSlot: boolean,
): BlockForm {
  const definition = findBlock(block.name);
  if (definition === undefined) return guessPlaceholder(block, isInSlot);
  return {
    shape: definition.shape,
    mouths: block.collapsed === true ? [] : mouthsOf(definition),
    slots: definition.slots ?? {},
    gives: givesOf(definition),
    isPlaceholder: false,
    isPlain: isPlainBlock(definition),
    belongsInside: definition.belongsInside ?? [],
  };
}
