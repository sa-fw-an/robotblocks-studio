import { expect, test } from 'vitest';
import type { SlotTypeDefinition } from '@rbs/plugin-api';
import { choiceWords, slotValueText } from '../src/editor/slot-text';

const SHELL: SlotTypeDefinition = {
  name: 'shell',
  holds: 'text',
  toText: (value) => (typeof value === 'string' ? value.replace('sea.', '') : ''),
  fromText: (text) => text,
};

const findSlotType = (fullName: string) => (fullName === 'sea.shell' ? SHELL : undefined);
const findText = (key: string) => key;

test("a plugin slot type's text value is drawn in that slot type's words", () => {
  expect(slotValueText('sea.conch', 'sea.shell', findSlotType, findText)).toBe('conch');
});

test('a value only a plugin that is off can word draws as …, never as raw data', () => {
  expect(slotValueText({ asset: 'a1' }, 'anything', findSlotType, findText)).toBe('…');
});

test('a base slot type draws text as it is', () => {
  expect(slotValueText('sea.conch', 'text', findSlotType, findText)).toBe('sea.conch');
});

test('an empty slot has no words, even for a plugin slot type', () => {
  expect(slotValueText(null, 'sea.shell', () => ({ ...SHELL, toText: String }), findText)).toBe('');
});

test("a dropdown's choice shows its words, or itself when it has none", () => {
  const findText = (key: string) => (key === 'sea.fish.options.any' ? 'any fish' : key);

  expect(choiceWords(findText, 'sea.fish', 'any')).toBe('any fish');
  expect(choiceWords(findText, 'sea.fish', 'cod')).toBe('cod');
});
