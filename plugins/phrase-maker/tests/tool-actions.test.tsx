// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeToolProject } from './projects';
import { showPhraseMaker as showInTool } from './show-phrase-maker';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// The default grid: six 1/4 notes and a 1/2 note, with ti, la, sol, mi and re 4 and a snare drum.
async function showPhraseMaker() {
  const started = await startPhraseMaker();
  render(<PhraseMakerView api={started.api} toolWindow={makeToolWindowStandIn()} />);
}

function cell(row: string, note: number): HTMLElement {
  return screen.getByRole('button', { name: `${row}, note ${note}` });
}

// The less used actions are in the ⋯ menu, as a person finds them.
function chooseMore(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}

test('Play is the first and only main action, and turns into Stop with the playing note in the status line', async () => {
  await showPhraseMaker();
  fireEvent.click(cell('snare', 2));
  vi.useFakeTimers();

  const main = screen.getByRole('button', { name: 'Play' });
  fireEvent.click(main);
  act(() => {
    vi.advanceTimersByTime(1);
  });

  expect(document.querySelectorAll('.rbs-tool-main')).toHaveLength(1);
  expect(document.querySelector('.rbs-tool-actions button')).toBe(main);
  expect(main.textContent).toBe('Stop');
  expect(screen.getByRole('status').textContent).toBe('Playing note 1 of 7');
});

test('the status line says how many rows, notes and marked cells the grid has', async () => {
  await showPhraseMaker();

  fireEvent.click(cell('snare', 2));

  expect(screen.getByRole('status').textContent).toBe('6 rows · 7 notes · 1 marked');
});

test('Clear, in the more menu, clears every mark', async () => {
  await showPhraseMaker();
  fireEvent.click(cell('snare', 2));

  chooseMore('Clear');

  expect(cell('snare', 2).getAttribute('aria-pressed')).toBe('false');
});

test('Clear also empties the lyrics when no cell is marked', async () => {
  await showPhraseMaker();
  chooseMore('Show lyrics');
  const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'Lyrics, note 1' });
  fireEvent.change(box, { target: { value: 'twin' } });
  fireEvent.blur(box);

  chooseMore('Clear');

  expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Lyrics, note 1' }).value).toBe('');
});

test('Hide lyrics takes the lyric boxes away again', async () => {
  await showPhraseMaker();
  chooseMore('Show lyrics');

  chooseMore('Hide lyrics');

  expect(screen.queryByRole('textbox', { name: 'Lyrics, note 1' })).toBeNull();
});

test('Save as action puts the notes inside the instrument the tool block names', async () => {
  const project = makeToolProject([
    { name: 'music.set-instrument', slots: { instrument: 'sound.violin' } },
  ]);
  const { record } = await showInTool(project, true, 't1');
  fireEvent.click(cell('snare', 2));

  fireEvent.click(screen.getByRole('button', { name: 'Save as action' }));

  const added = record.applied[0]?.changes.flatMap((change) =>
    change.kind === 'addBlock' ? [change] : [],
  );
  const setInstrument = added?.find(({ block }) => block.name === 'music.set-instrument');
  const action = added?.find(({ block }) => block.name === 'logic.action');
  const inside = added?.find(({ id }) => id === setInstrument?.block.inside?.do);
  expect(setInstrument?.block.slots).toEqual({ instrument: 'sound.violin' });
  expect(action?.block.inside?.do).toBe(setInstrument?.id);
  expect(inside?.block.name).toBe('music.note');
});
