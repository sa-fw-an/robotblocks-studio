// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { EditStep } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

const oneAction = makeToyProject({ a: { name: 'toy.action', slots: { name: 'hop' } } }, [
  { top: 'a', x: 0, y: 0 },
]);

function rename(before: string, after: string): EditStep {
  return {
    label: 'editor.steps.change',
    source: 'user',
    changes: [{ kind: 'setSlot', id: 'a', slot: 'name', before, after }],
    focus: ['a'],
  };
}

// The rows under the palettes that add a "say" block, by the words a screen reader reads.
function sayRows(): string[] {
  const names = screen
    .getByRole('tree', { name: 'Palettes' })
    .querySelectorAll('.rbs-palette-name');
  return [...names].map((name) => name.textContent).filter((words) => words.startsWith('say'));
}

test('a project template comes last in its palette, and follows the project as it is edited', async () => {
  const { source } = await mountEditor(oneAction);
  expect(sayRows()).toEqual(['say hi', 'say hop']);

  await act(async () => {
    source.apply(rename('hop', 'skip'));
    await Promise.resolve();
  });
  expect(sayRows()).toEqual(['say hi', 'say skip']);

  await act(async () => {
    source.undo();
    await Promise.resolve();
  });
  expect(sayRows()).toEqual(['say hi', 'say hop']);
});

test('a tap on a project template adds its block, filled in', async () => {
  const { source } = await mountEditor(oneAction);

  fireEvent.click(screen.getByText('say hop'));

  expect(Object.values(source.read().blocks)).toContainEqual({
    name: 'toy.say',
    slots: { words: 'hop' },
  });
});

test('Enter on a project template starts keyboard move mode with it', async () => {
  const { source } = await mountEditor(oneAction);
  const row = screen.getByText('say hop').closest('li');
  if (row === null) throw new Error('The row is missing');

  fireEvent.keyDown(row, { key: 'Enter' });
  fireEvent.keyDown(screen.getByRole('tree', { name: /^Blocks/ }), { key: 'Enter' });

  expect(Object.keys(source.read().blocks)).toHaveLength(2);
});

test('search finds a project template by the name it shows', async () => {
  await mountEditor(oneAction);

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'hop' } });

  const results = screen.getByRole('tree', { name: 'Search results' });
  expect(within(results).getByText('say hop')).toBeDefined();
});
