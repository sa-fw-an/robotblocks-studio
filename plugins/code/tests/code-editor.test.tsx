// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeProject } from './make-project';
import { editCode, ONE_CLEAR, showCode } from './show-code';

// New ids get no random letters here, so the tests know them.
beforeEach(() => {
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint8Array());
});

afterEach(cleanup);

test('Edit code starts from the code the blocks write', async () => {
  await showCode(ONE_CLEAR);

  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));

  expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(
    'async function stack1(mouse) {\n  await mouse.clear();\n}\n',
  );
});

test('Make blocks applies one step that swaps the old stack for the new blocks', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.penUp();\n}');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  const [step] = record.applied;
  expect(record.applied).toHaveLength(1);
  expect(step?.label).toBe('code.steps.makeBlocks');
  expect(step?.changes.map((change) => change.kind)).toEqual([
    'removeStack',
    'removeBlock',
    'addBlock',
    'addStack',
  ]);
  expect(record.said).toEqual(['The blocks now match the code.']);
});

test('code with a problem shows its line and changes nothing', async () => {
  const { record } = await editCode('async function a(mouse) {\n  await mouse.fly(3);\n}');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('alert').textContent).toBe(
    "Line 2: “mouse.fly” isn't a block the code view knows.",
  );
  expect(record.applied).toEqual([]);
});

test('Cancel asks before it drops changed code, and Keep editing keeps it', async () => {
  const { record } = await editCode('async function a(mouse) {\n}');

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(screen.getByRole('alertdialog').textContent).toContain('without making blocks?');
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toContain('function a');
  expect(record.unsavedWork).toEqual([true]);

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Stop editing' }));

  expect(record.unsavedWork).toEqual([true, false]);
  expect(screen.getByRole('button', { name: 'Edit code' })).toBeTruthy();
});

test('a problem shows the typed name as it is, even with $ signs in it', async () => {
  await editCode('async function a(mouse) {\n  await mouse.$$(3);\n}');

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(screen.getByRole('alert').textContent).toBe(
    "Line 2: “mouse.$$” isn't a block the code view knows.",
  );
});

test('when the blocks change during editing, Make blocks waits until the new code is loaded', async () => {
  const { record, changeProject } = await editCode('async function a(mouse) {\n}');

  await changeProject(makeProject({ b1: { name: 'turtle.pen-up' } }, ['b1']));

  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Make blocks' }).disabled).toBe(
    true,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Load the new code' }));
  expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(
    'async function stack1(mouse) {\n  await mouse.penUp();\n}\n',
  );
  expect(record.applied).toEqual([]);
  expect(record.unsavedWork.at(-1)).toBe(false);
});

test('Replace the blocks anyway makes the edited code into blocks after the blocks changed', async () => {
  const { record, changeProject } = await editCode('async function a(mouse) {\n}');
  await changeProject(makeProject({ b1: { name: 'turtle.pen-up' } }, ['b1']));

  fireEvent.click(screen.getByRole('button', { name: 'Replace the blocks anyway' }));

  expect(record.applied).toHaveLength(1);
});

test('Make blocks with the code unchanged changes nothing and adds no undo step', async () => {
  const { record } = await showCode(ONE_CLEAR);
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));

  fireEvent.click(screen.getByRole('button', { name: 'Make blocks' }));

  expect(record.applied).toEqual([]);
  expect(screen.getByRole('button', { name: 'Edit code' })).toBeTruthy();
});

test('Replace the blocks anyway matches stack2 to the second stack the code was written from', async () => {
  const twoClears = makeProject({ b1: { name: 'turtle.clear' }, b2: { name: 'turtle.clear' } }, [
    'b1',
    'b2',
  ]);
  const { record, changeProject } = await showCode(twoClears);
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  await changeProject(makeProject({ b2: { name: 'turtle.clear' } }, ['b2']));

  fireEvent.click(screen.getByRole('button', { name: 'Replace the blocks anyway' }));

  expect(record.applied[0]?.focus).toEqual(['code1', 'b2']);
});

test('while editing, the menu has no Load an example, which would throw the typed code away', async () => {
  await editCode('async function a(mouse) {\n}');

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));

  expect(screen.getByRole('menuitem', { name: 'Copy code' })).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: 'Load an example' })).toBeNull();
});
