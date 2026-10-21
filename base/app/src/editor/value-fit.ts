import type { SlotTypeDefinition, SlotTypeName, ValueTypeName } from '@rbs/plugin-api';

/** Finds a plugin's slot type by full name, like the Kernel registry's `slotTypes.get`. */
export type FindSlotType = (fullName: string) => SlotTypeDefinition | undefined;

// What each base slot type holds (04 §5.2). Dropdowns and names hold text; a file slot is checked when run.
const BASE_SLOT_HOLDS: Record<string, ValueTypeName> = {
  number: 'number',
  fraction: 'number',
  text: 'text',
  'yes-no': 'yes-no',
  dropdown: 'text',
  name: 'text',
  anything: 'anything',
  file: 'anything',
};

/** The value type a slot type wants. A plugin's slot type says what it holds (04 §5.2). */
export function slotWants(slotType: SlotTypeName, findSlotType: FindSlotType): ValueTypeName {
  return BASE_SLOT_HOLDS[slotType] ?? findSlotType(slotType)?.holds ?? 'anything';
}

function isPluginType(type: ValueTypeName): boolean {
  return type.includes('.');
}

// Rows of 04 §6.1 for a number, text or yes/no Value. "Checked when run" counts as a fit.
function baseValueFits(gives: ValueTypeName, wants: ValueTypeName): boolean {
  if (gives === 'yes-no') return wants === 'text';
  return wants !== 'yes-no';
}

/** Whether a Value that gives one type snaps into a slot that wants another (04 §6.1, 02 §3.3). */
export function valueFits(gives: ValueTypeName, wants: ValueTypeName): boolean {
  if (gives === wants || wants === 'anything' || gives === 'anything') return true;
  // A plugin's own type fits only its own slots, or a text slot (04 §6.1).
  if (isPluginType(gives)) return wants === 'text';
  return baseValueFits(gives, wants);
}
