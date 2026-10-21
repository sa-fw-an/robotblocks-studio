import type {
  BlockDefinition,
  ProjectBlock,
  Shape,
  SlotDefinitions,
  ValueTypeName,
} from '@rbs/plugin-api';

/** Finds a block's definition by full name, like the Kernel registry's `blocks.get`. */
export type FindBlock = (fullName: string) => BlockDefinition | undefined;

/** What the editor needs to know about one block in the project: its shape, mouths, slots and what it gives. */
export type BlockForm = {
  shape: Shape;
  mouths: readonly string[];
  slots: SlotDefinitions;
  // What a Value gives. A Yes/No gives yes/no; other shapes give nothing.
  gives: ValueTypeName | undefined;
  // A block whose plugin is off: it can be moved and deleted, but not edited (05 §9.1).
  isPlaceholder: boolean;
  belongsInside: readonly string[];
};

function mouthsOf(definition: BlockDefinition): readonly string[] {
  if (definition.shape === 'holder') return definition.mouths;
  if (definition.shape === 'start') return ['do'];
  if (definition.shape === 'end') return definition.mouths ?? [];
  return [];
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
    mouths,
    slots,
    gives: shape === 'value' ? 'anything' : undefined,
    isPlaceholder: true,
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
    mouths: mouthsOf(definition),
    slots: definition.slots ?? {},
    gives: givesOf(definition),
    isPlaceholder: false,
    belongsInside: definition.belongsInside ?? [],
  };
}
