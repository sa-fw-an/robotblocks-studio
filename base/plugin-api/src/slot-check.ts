import { readFraction } from './fraction';
import type { ProjectSlotValue } from './project';
import { assetIdOf, pluggedBlockId } from './slot-ids';
import type { SlotDefinition } from './slots';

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
  file: (value) => assetIdOf(value) !== undefined,
};

/** Whether one value has the kind its slot type holds, as opening a project file checks. A plugged block always fits; an empty slot, `null`, fits when `canBeEmpty`. Rules like `min` are not checked. */
export function fitsSlotValue(
  slot: SlotDefinition,
  value: ProjectSlotValue,
  canBeEmpty: boolean,
): boolean {
  if (pluggedBlockId(value) !== undefined) return true;
  if (value === null && canBeEmpty) return true;
  if (slot.type === 'dropdown') return isAllowedOption(slot, value);
  const check = VALUE_CHECKS[slot.type];
  // `anything` takes any value, and a plugin's slot type has no value check in Plugin API v0.
  return check === undefined || check(value);
}
