import { readFraction } from '@rbs/plugin-api';
import type {
  BlockId,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  SlotDefinition,
} from '@rbs/plugin-api';
import { sortedBlocks } from './block-order';
import { isList, pluggedBlockId } from './links';
import type { OpenProblem } from './open-report';
import { findDefinition } from './placeholders';
import type { ProgramSetup } from './program-setup';

function isAssetRef(value: ProjectSlotValue): boolean {
  if (typeof value !== 'object' || value === null || isList(value)) return false;
  return 'asset' in value && typeof value.asset === 'string';
}

function isAllowedOption(slot: SlotDefinition, value: ProjectSlotValue): boolean {
  if (typeof value !== 'string') return false;
  if (slot.options === undefined || 'kind' in slot.options) return true;
  return slot.options.includes(value);
}

const VALUE_CHECKS: Record<string, (value: ProjectSlotValue) => boolean> = {
  number: (value) => typeof value === 'number',
  fraction: (value) =>
    typeof value === 'number' || (typeof value === 'string' && readFraction(value) !== undefined),
  text: (value) => typeof value === 'string',
  name: (value) => typeof value === 'string',
  'yes-no': (value) => typeof value === 'boolean',
  file: isAssetRef,
};

// Checks only the value's type, as the open check asks; rules like `min` are checked by the editor (04 §5.3).
function fitsOneValue(slot: SlotDefinition, value: ProjectSlotValue): boolean {
  if (pluggedBlockId(value) !== undefined) return true;
  if (slot.type === 'dropdown') return isAllowedOption(slot, value);
  const check = VALUE_CHECKS[slot.type];
  // `anything` takes any value, and a plugin's slot type has no value check in Plugin API v0.
  return check === undefined || check(value);
}

function fitsSlot(slot: SlotDefinition, value: ProjectSlotValue): boolean {
  if (slot.many === undefined) return fitsOneValue(slot, value);
  return isList(value) && value.every((item) => fitsOneValue(slot, item));
}

function defaultValueOf(slot: SlotDefinition): ProjectSlotValue {
  if (slot.many === undefined) return slot.default;
  return Array.from({ length: slot.many.count }, () => slot.default);
}

function repairBlockSlots(
  project: Project,
  [id, block]: [BlockId, ProjectBlock],
  setup: ProgramSetup,
): OpenProblem[] {
  const definition = findDefinition(project, block, setup);
  if (definition?.slots === undefined) return [];

  const slots = block.slots ?? {};
  block.slots = slots;
  const problems: OpenProblem[] = [];
  for (const [slotName, slot] of Object.entries(definition.slots)) {
    const saved = slots[slotName];
    if (saved !== undefined && fitsSlot(slot, saved)) continue;
    slots[slotName] = defaultValueOf(slot);
    if (saved !== undefined) {
      problems.push({ kind: 'badSlotValue', block: id, slot: slotName, oldValue: saved });
    }
  }
  return problems;
}

// A slot the project doesn't have yet gets its default, unreported; a value that doesn't fit is reset (05 §6).
export function repairSlots(project: Project, setup: ProgramSetup): OpenProblem[] {
  return sortedBlocks(project).flatMap((entry) => repairBlockSlots(project, entry, setup));
}
