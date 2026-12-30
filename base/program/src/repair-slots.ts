import { fitsSlotValue, isList } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  BlockId,
  PlainValue,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinition,
} from '@rbs/plugin-api';
import { sortedBlocks } from './block-order';
import type { OpenProblem } from './open-report';
import { makeDefinitionFinder } from './placeholders';
import type { DefinitionFinder } from './placeholders';
import type { ProgramSetup } from './program-setup';

// JSON reads a number too big to hold, like 1e999, as Infinity: nothing can use it, and it can't be saved again.
const isEndless = (value: unknown): boolean => value === Infinity || value === -Infinity;

function hasEndlessNumber(value: PlainValue): boolean {
  return (
    isEndless(value) ||
    (typeof value === 'object' && Object.values(value ?? {}).some(hasEndlessNumber))
  );
}

function fitsOneValue(slot: SlotDefinition, value: PlainValue, canBeEmpty: boolean): boolean {
  return !hasEndlessNumber(value) && fitsSlotValue(slot, value, canBeEmpty);
}

function fitsSlot(slot: SlotDefinition, value: ProjectSlotValue, canBeEmpty: boolean): boolean {
  // Some slot types take anything, but only a growing slot holds a list.
  if (slot.many === undefined) return !isList(value) && fitsOneValue(slot, value, canBeEmpty);
  return isList(value) && value.every((item) => fitsOneValue(slot, item, canBeEmpty));
}

// An empty slot, saved as null, is one a plugged block left. A plain value block's slot never takes one.
function canSlotsBeEmpty(definition: BlockDefinition): boolean {
  return !('plain' in definition && definition.plain === true);
}

// Whether opening a project keeps this value in the block's slot.
export function fitsBlockSlot(
  definition: BlockDefinition,
  slot: SlotDefinition,
  value: ProjectSlotValue,
): boolean {
  return fitsSlot(slot, value, canSlotsBeEmpty(definition));
}

function defaultValueOf(slot: SlotDefinition): ProjectSlotValue {
  if (slot.many === undefined) return slot.default;
  return Array.from({ length: slot.many.count }, () => slot.default);
}

function repairBlockSlots(
  [id, block]: [BlockId, ProjectBlock],
  findDefinition: DefinitionFinder,
): OpenProblem[] {
  const definition = findDefinition(block);
  if (definition?.slots === undefined) return [];

  const slots = block.slots ?? {};
  block.slots = slots;
  const problems: OpenProblem[] = [];
  const canBeEmpty = canSlotsBeEmpty(definition);
  for (const [slotName, slot] of Object.entries(definition.slots)) {
    const saved = slots[slotName];
    if (saved !== undefined && fitsSlot(slot, saved, canBeEmpty)) continue;
    slots[slotName] = defaultValueOf(slot);
    if (saved !== undefined) {
      problems.push({ kind: 'badSlotValue', block: id, slot: slotName, oldValue: saved });
    }
  }
  return problems;
}

// A slot the project doesn't have yet gets its default, unreported; a value that doesn't fit is reset.
export function repairSlots(project: Project, setup: ProgramSetup): OpenProblem[] {
  const findDefinition = makeDefinitionFinder(project, setup);
  return sortedBlocks(project).flatMap((entry) => repairBlockSlots(entry, findDefinition));
}
