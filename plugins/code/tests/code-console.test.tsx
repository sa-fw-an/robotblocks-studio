// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeProject } from './make-project';
import { showCode } from './show-code';

afterEach(cleanup);

const TWO_BLOCKS = makeProject(
  { b1: { name: 'turtle.clear', next: 'b2' }, b2: { name: 'turtle.pen-up' } },
  ['b1'],
);

test('a block that fails while running shows in the console with the line of its code', async () => {
  const { sendMessage } = await showCode(TWO_BLOCKS);

  await act(async () => {
    sendMessage('run.blockFailed', { block: 'b2', code: 'broken' });
    await Promise.resolve();
  });

  expect(screen.getByRole('log').textContent).toContain('Line 3: this block stopped');
});

test('a console line about a block shows that block when pressed', async () => {
  const { record, sendMessage } = await showCode(TWO_BLOCKS);
  await act(async () => {
    sendMessage('run.blockFailed', { block: 'b2', code: 'broken' });
    await Promise.resolve();
  });

  fireEvent.click(screen.getByRole('button', { name: /Line 3/ }));

  expect(record.shown).toEqual(['b2']);
});

test('what a print block prints goes to the console', async () => {
  const { sendMessage } = await showCode(TWO_BLOCKS);

  await act(async () => {
    sendMessage('logic.printed', { text: 'hello', thread: 1 });
    await Promise.resolve();
  });

  expect(screen.getByRole('log').textContent).toContain('hello');
});

test('the console can be hidden and made taller with the arrow keys', async () => {
  const { sendMessage } = await showCode(TWO_BLOCKS);
  await act(async () => {
    sendMessage('logic.printed', { text: 'hello', thread: 1 });
    await Promise.resolve();
  });
  const divider = screen.getByRole('separator', { name: 'Console height' });

  fireEvent.keyDown(divider, { key: 'ArrowUp' });
  expect(divider.getAttribute('aria-valuenow')).toBe('164');
  fireEvent.click(screen.getByRole('button', { name: 'Hide the console' }));

  expect(screen.queryByRole('log')).toBeNull();
});

test('Load an example puts the example program in the editor', async () => {
  await showCode(TWO_BLOCKS);

  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Load an example' }));

  const editor = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'Code to make into blocks',
  });
  expect(editor.value).toContain('async function stack1(mouse) {');
});

test('the Code map shows a box for each stack, and a press on a box shows its stack', async () => {
  const project = makeProject(
    {
      s1: { name: 'logic.start', inside: { do: 'c1' } },
      c1: { name: 'logic.do', slots: { name: 'jump' } },
      a1: { name: 'logic.action', slots: { name: 'jump' } },
    },
    ['s1', 'a1'],
  );
  const { record } = await showCode(project);

  fireEvent.click(screen.getByRole('button', { name: 'Code map' }));
  fireEvent.click(screen.getByRole('button', { name: 'action jump' }));

  expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  expect(record.shown).toEqual(['a1']);
});
