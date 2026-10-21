import type { Registry } from '@rbs/kernel';
import type { BaseSlotValues, PickerProps } from '@rbs/plugin-api';
import type { ComponentType } from 'react';
import { FileChooser } from './file-chooser';
import { FractionWheel } from './fraction-wheel';
import { DropdownList, YesNoSwitch } from './list-pickers';
import { NameList } from './name-list';
import { NumberPad } from './number-pad';
import { AnythingBox, TextBox, makeTypedTextPicker } from './text-pickers';

const BASE_PICKERS: Record<keyof BaseSlotValues, ComponentType<PickerProps>> = {
  number: NumberPad,
  fraction: FractionWheel,
  text: TextBox,
  'yes-no': YesNoSwitch,
  dropdown: DropdownList,
  name: NameList,
  anything: AnythingBox,
  file: FileChooser,
};

function isBaseSlotType(name: string): name is keyof BaseSlotValues {
  return Object.hasOwn(BASE_PICKERS, name);
}

/** Gives the picker for a slot type, or undefined when no plugin that is on adds that slot type (08 §11.1). */
export function findPicker(
  slotTypeName: string,
  registry: Registry,
): ComponentType<PickerProps> | undefined {
  if (isBaseSlotType(slotTypeName)) return BASE_PICKERS[slotTypeName];
  const slotType = registry.slotTypes.get(slotTypeName);
  if (slotType === undefined) return undefined;
  return slotType.picker ?? makeTypedTextPicker(slotType);
}
