// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ADDER_TOOL } from './example-tool';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(cleanup);

test('"Every tool that writes blocks undoes in one step": the example tool adds a block, one undo takes it back, and it closes', async () => {
  const shown = await showWindow({ contents: { ...SEA_WITH_PIECES, tools: [ADDER_TOOL] } });
  const blocksBefore = shown.program.read().blocks;
  act(() => {
    shown.kernel.apiFor('sea').tools.open('adder');
  });

  fireEvent.click(screen.getByRole('button', { name: 'Add a swim block' }));
  expect(Object.values(shown.program.read().blocks)).toContainEqual({
    name: 'sea.swim',
    slots: { far: 4 },
  });

  // Ctrl+Z works inside a tool window too.
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Adder' }), { key: 'z', ctrlKey: true });
  expect(shown.program.read().blocks).toEqual(blocksBefore);
  expect(shown.program.canUndo()).toBe(false);

  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog', { name: 'Adder' })).toBeNull();
});
