// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { FileChooser } from '../src/pickers/file-chooser';
import { findPicker } from '../src/pickers/find-picker';
import { FractionWheel } from '../src/pickers/fraction-wheel';
import { DropdownList, YesNoSwitch } from '../src/pickers/list-pickers';
import { NameList } from '../src/pickers/name-list';
import { NumberPad } from '../src/pickers/number-pad';
import { AnythingBox, TextBox } from '../src/pickers/text-pickers';
import { PICKER_SEA_CONTENTS } from './picker-sea';
import { renderPicker } from './picker-setup';
import { startSea } from './test-base';

afterEach(cleanup);

test('each base slot type has its own base picker', async () => {
  const { registry } = await startSea(PICKER_SEA_CONTENTS);
  expect(findPicker('number', registry)).toBe(NumberPad);
  expect(findPicker('fraction', registry)).toBe(FractionWheel);
  expect(findPicker('text', registry)).toBe(TextBox);
  expect(findPicker('yes-no', registry)).toBe(YesNoSwitch);
  expect(findPicker('dropdown', registry)).toBe(DropdownList);
  expect(findPicker('name', registry)).toBe(NameList);
  expect(findPicker('anything', registry)).toBe(AnythingBox);
  expect(findPicker('file', registry)).toBe(FileChooser);
});

test("a plugin's slot type uses the picker the plugin gives", async () => {
  const { registry } = await startSea(PICKER_SEA_CONTENTS);
  expect(findPicker('sea.wave', registry)).toBe(registry.slotTypes.get('sea.wave')?.picker);
});

test("a plugin's slot type without a picker is typed as text, read the slot type's own way", async () => {
  const { registry } = await startSea(PICKER_SEA_CONTENTS);
  const Picker = findPicker('sea.depth', registry);
  if (Picker === undefined) throw new Error('sea.depth has no picker');
  const calls = renderPicker(Picker, { value: 5 });
  const box = screen.getByRole('textbox', { name: 'Type a value' });
  expect(box).toHaveProperty('value', '5 m');
  fireEvent.change(box, { target: { value: '12 m' } });
  fireEvent.submit(box);
  expect(calls.commits).toEqual([12]);
});

test('a slot type no plugin that is on adds has no picker', async () => {
  const { registry } = await startSea(PICKER_SEA_CONTENTS);
  expect(findPicker('moon.tide', registry)).toBeUndefined();
});

test('a name like toString is not mistaken for a base slot type', async () => {
  const { registry } = await startSea(PICKER_SEA_CONTENTS);
  expect(findPicker('toString', registry)).toBeUndefined();
});
