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

// A line's button is named by its code; the indent in front doesn't count.
function lineButton(code: string): HTMLElement | undefined {
  return screen.getAllByRole('button').find((button) => button.textContent.trim() === code);
}

test('the tool shows each block of the project as a line of code', async () => {
  await showCode(SQUARE);

  expect(lineButton('await mouse.forward(100);')).toBeTruthy();
  expect(lineButton('for (let i = 0; i < 4; i++) {')).toBeTruthy();
});

test('a click on a line shows its block in the editor', async () => {
  const { record } = await showCode(SQUARE);

  const line = lineButton('await mouse.right(90);');
  if (line !== undefined) fireEvent.click(line);

  expect(record.shown).toEqual(['b3']);
});

test('the code follows a change to the project', async () => {
  const { changeProject } = await showCode(SQUARE);

  await changeProject(makeProject({ b1: { name: 'turtle.pen-up' } }, ['b1']));

  expect(lineButton('await mouse.penUp();')).toBeTruthy();
  expect(lineButton('await mouse.forward(100);')).toBeUndefined();
});

test('with no stacks the tool says there is nothing to show', async () => {
  await showCode(makeProject({}, []));

  expect(screen.getByText('No blocks yet. Add some blocks to see their code here.')).toBeTruthy();
});

test('Copy code puts the whole code on the clipboard and says so', async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const { record } = await showCode(makeProject({ b1: { name: 'turtle.clear' } }, ['b1']));

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
    await Promise.resolve();
  });

  expect(writeText).toHaveBeenCalledWith(
    'async function stack1(mouse) {\n  await mouse.clear();\n}\n',
  );
  expect(record.said).toEqual(['Code copied.']);
});
