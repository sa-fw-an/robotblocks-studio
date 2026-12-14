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
  const toolWindow: ToolWindow = {
    openedFrom: undefined,
    mode: 'floating',
    saved,
    save: (value) => kept.push(value),
    setUnsavedWork: () => undefined,
    close: () => undefined,
  };
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow} />);
  return { kept };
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
