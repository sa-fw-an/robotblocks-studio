import type { PlainValue } from './plain-value';
import type { SlotDefinition, SlotRules } from './slots';

/** What the editor hands a slot type's picker. Preview makes no edit step; commit makes one (08 §11.1). */
export type PickerProps = {
  value: PlainValue;
  rules: SlotRules;
  quickPicks: readonly PlainValue[];
  options: SlotDefinition['options'];
  preview(value: PlainValue): void;
  commit(value: PlainValue): void;
  cancel(): void;
};
