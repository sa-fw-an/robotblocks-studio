// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Kernel } from '@rbs/kernel';
import type { EditStep, ProjectBlock } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { connectProgram, makeEditorView, makeFindText } from '../src/index';
import type { ProjectSource, SlotPlace } from '../src/index';
import { PickerHost } from '../src/pickers/picker-host';
import english from '../text/en.json' with { type: 'json' };
import { PICKER_SEA_CONTENTS } from './picker-sea';
import { makeProgram, messagesDelivered, startSea } from './test-base';
import { typeAndPressEnter } from './picker-setup';

afterEach(cleanup);

const findText = makeFindText({ ...english, sea: { swim: { slots: { far: 'how far' } } } }, {});
// Every letter is 8 px wide, so word widths are known in tests.
const LETTER_WIDTH = 8;

function addBlock(id: string, block: ProjectBlock): EditStep {
  return {
    label: 'Add block',
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
}

async function openPickerOn(place: SlotPlace, blocks: Record<string, ProjectBlock>) {
  const kernel: Kernel = await startSea(PICKER_SEA_CONTENTS);
  const source: ProjectSource = connectProgram(makeProgram(kernel), kernel.messages);
  for (const [id, block] of Object.entries(blocks)) source.apply(addBlock(id, block));
  const view = makeEditorView();
  render(
    <PickerHost
      view={view}
      source={source}
      registry={kernel.registry}
      findText={findText}
      announcer={{ announce: () => undefined }}
      measureText={(text) => text.length * LETTER_WIDTH}
      apiFor={(plugin) => kernel.apiFor(plugin)}
      findSlotBox={() => undefined}
      onCommit={(changed, before, after) => {
        source.apply({
          label: 'Change value',
          source: 'user',
          changes: [{ kind: 'setSlot', id: changed.block, slot: changed.slot, before, after }],
          focus: [changed.block],
        });
      }}
    />,
  );
  act(() => {
    view.setState({ openPicker: place });
  });
  return { source, view };
}

const SWIM_FAR = { block: 'b1', slot: 'far' };
const ONE_SWIM = { b1: { name: 'sea.swim', slots: { far: 4 } } };

function farValue(source: ProjectSource) {
  return source.read().blocks.b1?.slots?.far;
}

test('Picker edits are one step each.', async () => {
  const { source } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  typeAndPressEnter('7');
  expect(farValue(source)).toBe(7);
  source.undo();
  expect(farValue(source)).toBe(4);
  source.undo();
  expect(source.read().blocks.b1).toBeUndefined();
});

test('the picker opens as a dialog named after its slot', async () => {
  await openPickerOn(SWIM_FAR, ONE_SWIM);
  expect(screen.getByRole('dialog', { name: 'how far' })).toBeDefined();
});

test('a committed picker closes', async () => {
  const { view } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  typeAndPressEnter('7');
  expect(view.getState().openPicker).toBeUndefined();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Escape closes the picker and changes nothing', async () => {
  const { source, view } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  fireEvent.click(screen.getByRole('button', { name: '9' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(view.getState().openPicker).toBeUndefined();
  expect(farValue(source)).toBe(4);
});

test('tapping away commits the last value picked', async () => {
  const { source } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  fireEvent.click(screen.getByRole('button', { name: '9' }));
  fireEvent.click(screen.getByRole('dialog').previousElementSibling ?? document.body);
  expect(farValue(source)).toBe(9);
});

test('tapping away from text that is not allowed keeps the old value, not its good first part', async () => {
  const { source } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  const box = screen.getByRole('textbox', { name: 'Type a value' });
  for (const typed of ['1', '12', '12a']) fireEvent.change(box, { target: { value: typed } });
  fireEvent.click(screen.getByRole('dialog').previousElementSibling ?? document.body);
  expect(farValue(source)).toBe(4);
});

test('the box opens with the old value selected, so typing replaces it', async () => {
  await openPickerOn(SWIM_FAR, { b1: { name: 'sea.swim', slots: { far: 400 } } });
  const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'Type a value' });
  expect(document.activeElement).toBe(box);
  expect([box.selectionStart, box.selectionEnd]).toEqual([0, 3]);
});

test('tapping away with nothing picked makes no edit step', async () => {
  const { source, view } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  fireEvent.click(screen.getByRole('dialog').previousElementSibling ?? document.body);
  expect(view.getState().openPicker).toBeUndefined();
  source.undo();
  expect(source.read().blocks.b1).toBeUndefined();
});

test('committing the value the slot already has makes no edit step', async () => {
  const { source } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  typeAndPressEnter('4');
  source.undo();
  expect(source.read().blocks.b1).toBeUndefined();
});

const EMPTY_SWIM = { b1: { name: 'sea.swim', slots: { far: null } } };

test('the picker of an empty slot opens with an empty box', async () => {
  await openPickerOn(SWIM_FAR, EMPTY_SWIM);
  expect(screen.getByRole('textbox', { name: 'Type a value' })).toHaveProperty('value', '');
});

test('a value picked for an empty slot fills it as one edit step', async () => {
  const { source } = await openPickerOn(SWIM_FAR, EMPTY_SWIM);
  typeAndPressEnter('7');
  expect(farValue(source)).toBe(7);
  source.undo();
  expect(farValue(source)).toBeNull();
});

test('tapping away from an empty slot with nothing picked leaves it empty', async () => {
  const { source } = await openPickerOn(SWIM_FAR, EMPTY_SWIM);
  fireEvent.click(screen.getByRole('dialog').previousElementSibling ?? document.body);
  expect(farValue(source)).toBeNull();
});

test('the picker closes without saving when its block is deleted', async () => {
  const { source, view } = await openPickerOn(SWIM_FAR, ONE_SWIM);
  await act(async () => {
    source.undo();
    await messagesDelivered();
  });
  expect(view.getState().openPicker).toBeUndefined();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a name slot lists the names of its kind already in the project', async () => {
  await openPickerOn(
    { block: 'f1', slot: 'fish' },
    {
      f1: { name: 'sea.name-fish', slots: { fish: 'nemo' } },
      f2: { name: 'sea.name-fish', slots: { fish: 'dory' } },
      f3: { name: 'sea.name-fish', slots: { fish: 'nemo' } },
    },
  );
  const names = screen.getAllByRole('option').map((option) => option.textContent);
  expect(names).toEqual(['dory', 'nemo']);
});

test('A test plugin registers a new slot type with a wheel picker, with no editor changes.', async () => {
  const { source } = await openPickerOn(
    { block: 's1', slot: 'wave' },
    { s1: { name: 'sea.surf', slots: { wave: 'small' } } },
  );
  fireEvent.click(screen.getByRole('radio', { name: 'big' }));
  expect(source.read().blocks.s1?.slots?.wave).toBe('big');
});

test('a plugin picker gets its own plugin api and the slot picker options', async () => {
  await openPickerOn(
    { block: 't1', slot: 'tide' },
    { t1: { name: 'sea.turn-tide', slots: { tide: 'high' } } },
  );
  expect(screen.getByText('sea heard fifths')).toBeTruthy();
});
