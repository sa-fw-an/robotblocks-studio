// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PlainValue, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeProject } from './projects';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(() => {
  cleanup();
});

async function showPhraseMaker(saved?: PlainValue) {
  const started = await startPhraseMaker(makeProject());
  const kept: PlainValue[] = [];
  const unsavedWork: boolean[] = [];
  const toolWindow: ToolWindow = {
    openedFrom: undefined,
    mode: 'floating',
    saved: undefined,
    save: () => undefined,
    savedWork: saved,
    saveWork: (value) => kept.push(value),
    setUnsavedWork: (hasUnsavedWork) => unsavedWork.push(hasUnsavedWork),
    close: () => undefined,
  };
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow} />);
  return { kept, unsavedWork };
}

function isMarked(name: string): boolean {
  return screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true';
}

test('the marked cells are remembered: closing the window and opening it again brings them back', async () => {
  const { kept } = await showPhraseMaker();
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, note 1' }));
  cleanup();

  await showPhraseMaker(kept.at(-1));

  expect(isMarked('sol 4, note 1')).toBe(true);
  expect(isMarked('sol 4, note 2')).toBe(false);
});

// Each tool block keeps its own grid, so a window that brings cells back loses nothing when it closes.
test('a window that brings kept cells back has no unsaved work, so closing it does not ask', async () => {
  const { kept } = await showPhraseMaker();
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, note 1' }));
  cleanup();

  const { unsavedWork } = await showPhraseMaker(kept.at(-1));

  expect(unsavedWork).toEqual([]);
});

test('a window with nothing kept starts with no unsaved work', async () => {
  const { unsavedWork } = await showPhraseMaker();

  expect(unsavedWork).toEqual([]);
});

// Only the newest 20 kept works stay, so opening many tool blocks must not push out real work.
test('opening the window keeps nothing until a cell is clicked', async () => {
  const { kept } = await showPhraseMaker();

  expect(kept).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, note 1' }));
  expect(kept).toHaveLength(1);
});
