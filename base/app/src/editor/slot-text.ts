import type { ProjectSlotValue, SlotTypeName } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { FindSlotType } from './value-fit';

// Text slots show about 20 characters, then "…"; the full text shows on focus and to screen readers (08 §4.2).
const SHORT_TEXT_LENGTH = 20;

/** A typed slot value as words, like `4`, `1/3` or `yes`. A plugin's slot type turns its own values into text. */
export function slotValueText(
  value: ProjectSlotValue,
  slotType: SlotTypeName,
  findSlotType: FindSlotType,
  findText: FindText,
): string {
  if (value !== null && typeof value === 'object' && 'asset' in value) {
    return findText('editor.file');
  }
  // A plugin's slot type words every value it holds, text too, like `sound.piano` as "piano" (04 §5.2).
  const plugin = findSlotType(slotType);
  if (plugin !== undefined) return plugin.toText(value);
  if (typeof value === 'boolean') return findText(value ? 'editor.yes' : 'editor.no');
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (value === null) return '';
  return JSON.stringify(value);
}

/** The words cut to fit the slot, with "…" when they are longer (08 §4.2). */
export function shortText(text: string): string {
  return text.length <= SHORT_TEXT_LENGTH ? text : `${text.slice(0, SHORT_TEXT_LENGTH)}…`;
}
