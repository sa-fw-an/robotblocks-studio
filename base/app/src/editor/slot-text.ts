import type { ProjectSlotValue, SlotTypeName } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { FindSlotType } from './value-fit';

// Text slots show about 20 characters, then "…"; the full text shows on focus and to screen readers.
const SHORT_TEXT_LENGTH = 20;
// Stands for a value only a plugin that is off can put into words.
const UNKNOWN_VALUE = '…';

/** A typed slot value as words, like `4`, `1/3` or `yes`. A plugin's slot type turns its own values into text. */
export function slotValueText(
  value: ProjectSlotValue,
  slotType: SlotTypeName,
  findSlotType: FindSlotType,
  findText: FindText,
): string {
  // An empty slot has no words, so a plugin's slot type never sees null.
  if (value === null) return '';
  // A plugin's slot type words every value it holds, text too, like `sound.piano` as "piano".
  const plugin = findSlotType(slotType);
  if (plugin !== undefined) return plugin.toText(value);
  if (typeof value === 'boolean') return findText(value ? 'editor.yes' : 'editor.no');
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return UNKNOWN_VALUE;
}

/** The words of a dropdown's choice, as its picker shows them. A choice without words shows as it is. */
export function choiceWords(findText: FindText, blockName: string, choice: string): string {
  const key = `${blockName}.options.${choice}`;
  const words = findText(key);
  return words === key ? choice : words;
}

/** The words cut to fit the slot, with "…" when they are longer. */
export function shortText(text: string): string {
  return text.length <= SHORT_TEXT_LENGTH ? text : `${text.slice(0, SHORT_TEXT_LENGTH)}…`;
}
