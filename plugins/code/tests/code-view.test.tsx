// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeProject } from './make-project';
import { showCode } from './show-code';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const SQUARE = makeProject(
  {
    b1: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b2' } },
    b2: { name: 'turtle.forward', slots: { steps: 100 }, next: 'b3' },
    b3: { name: 'turtle.right', slots: { degrees: 90 } },
  },
  ['b1'],
);

// A line is named by its code; the indent in front doesn't count.
function codeLine(code: string): HTMLElement | undefined {
  return screen.getAllByRole('option').find((line) => line.textContent.trim() === code);
}

test('the tool shows each block of the project as a line of code', async () => {
  await showCode(SQUARE);

  expect(codeLine('await mouse.forward(100);')).toBeTruthy();
  expect(codeLine('for (let i = 0; i < 4; i++) {')).toBeTruthy();
});

test('a click on a line shows its block in the editor', async () => {
  const { record } = await showCode(SQUARE);

  const line = codeLine('await mouse.right(90);');
  if (line !== undefined) fireEvent.click(line);

  expect(record.shown).toEqual(['b3']);
});

test('the code follows a change to the project', async () => {
  const { changeProject } = await showCode(SQUARE);

  await changeProject(makeProject({ b1: { name: 'turtle.pen-up' } }, ['b1']));

  expect(codeLine('await mouse.penUp();')).toBeTruthy();
  expect(codeLine('await mouse.forward(100);')).toBeUndefined();
});

test('with no stacks the tool says there is nothing to show', async () => {
  await showCode(makeProject({}, []));

  expect(screen.getByText('No blocks yet. Add some blocks to see their code here.')).toBeTruthy();
});

test('Copy code puts the whole code on the clipboard and says so', async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const { record } = await showCode(makeProject({ b1: { name: 'turtle.clear' } }, ['b1']));

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy code' }));
    await Promise.resolve();
  });

  expect(writeText).toHaveBeenCalledWith(
    'async function stack1(mouse) {\n  await mouse.clear();\n}\n',
  );
  expect(record.said).toEqual(['Code copied.']);
});

test('the code is one tab stop, not one for each line', async () => {
  await showCode(SQUARE);

  const tabStops = screen.getAllByRole('option').filter((line) => line.tabIndex === 0);

  expect(tabStops).toHaveLength(1);
});

test('the arrow keys move between lines, and Enter shows the block of the line', async () => {
  const { record } = await showCode(SQUARE);
  const list = screen.getByRole('listbox', { name: 'Code, one line per block' });

  fireEvent.keyDown(list, { key: 'ArrowDown' });
  fireEvent.keyDown(list, { key: 'ArrowDown' });
  fireEvent.keyDown(list, { key: 'Enter' });

  expect(document.activeElement?.textContent.trim()).toBe('await mouse.forward(100);');
  expect(record.shown).toEqual(['b2']);
});

test('the code is written again only when the project changes, not each time the tool draws', async () => {
  const { record } = await showCode(SQUARE);
  const readsBefore = record.reads;

  fireEvent.keyDown(screen.getByRole('listbox'), { key: 'End' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit code' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(record.reads).toBe(readsBefore);
});

test('How to write it writes no examples while it is closed', async () => {
  await showCode(SQUARE);

  expect(screen.queryByRole('searchbox', { name: 'Find a block by its code' })).toBeNull();
});

test('How to write it finds a block by its code', async () => {
  await showCode(SQUARE);
  fireEvent.click(screen.getByText('How to write it'));

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a block by its code' }), {
    target: { value: 'penup' },
  });

  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'await mouse.penUp();',
  ]);
});
