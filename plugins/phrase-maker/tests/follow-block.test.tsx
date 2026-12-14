// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Project, ProjectBlock, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeProject, makeToolProject } from './projects';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(cleanup);

const DO_5 = { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 5 } } };
const LA_4 = { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } };
const HERTZ_392 = { name: 'music.hertz', slots: { hz: 392 } };
const TWO_NOTES = { name: 'music.rhythm', slots: { count: 2, value: '1/4' } };

function toolProject(rows: ProjectBlock[]): Project {
  return makeToolProject([...rows, TWO_NOTES]);
}

async function openFromBlock(project: Project) {
  const started = await startPhraseMaker(project);
  const toolWindow: ToolWindow = {
    openedFrom: 't1',
    mode: 'floating',
    saved: undefined,
    savedWork: undefined,
    saveWork: () => undefined,
    save: () => undefined,
    setUnsavedWork: () => undefined,
    close: () => undefined,
  };
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow} />);
  // Acts out the Program: the project changes, then program.changed comes after the step.
  const changeProject = async (next: Project) => {
    started.shown.project = next;
    await act(async () => {
      started.kernel.messages.send('program.changed', {});
      await Promise.resolve();
    });
  };
  return { ...started, changeProject };
}

function rowNames(): (string | null)[] {
  return screen.getAllByRole('rowheader').map((header) => header.textContent);
}

function isMarked(row: string, note: number): boolean {
  const cell = screen.getByRole('button', { name: `${row}, note ${note}` });
  return cell.getAttribute('aria-pressed') === 'true';
}

test('an undo of an added row takes the row out of the open grid, and the marks stay', async () => {
  const { changeProject } = await openFromBlock(toolProject([DO_5, LA_4]));
  fireEvent.click(screen.getByRole('button', { name: 'la 4, note 2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));

  await changeProject(toolProject([DO_5, LA_4]));

  expect(rowNames()).toEqual(['do 5', 'la 4']);
  expect(isMarked('la 4', 2)).toBe(true);
});

test('a redo puts the row back, empty, and the other marks stay', async () => {
  const { changeProject } = await openFromBlock(toolProject([DO_5, LA_4]));
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));
  fireEvent.click(screen.getByRole('button', { name: '392 Hz, note 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'do 5, note 2' }));
  await changeProject(toolProject([DO_5, LA_4]));

  await changeProject(toolProject([DO_5, LA_4, HERTZ_392]));

  expect(rowNames()).toEqual(['do 5', 'la 4', '392 Hz']);
  expect(isMarked('392 Hz', 1)).toBe(false);
  expect(isMarked('do 5', 2)).toBe(true);
});

test('an edit to the blocks inside the tool block changes the open grid, and writes nothing back', async () => {
  const { changeProject, record } = await openFromBlock(toolProject([DO_5, LA_4]));
  fireEvent.click(screen.getByRole('button', { name: 'do 5, note 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'la 4, note 2' }));

  await changeProject(toolProject([HERTZ_392, DO_5]));

  expect(rowNames()).toEqual(['392 Hz', 'do 5']);
  expect(isMarked('do 5', 1)).toBe(true);
  expect(isMarked('392 Hz', 2)).toBe(false);
  expect(record.applied).toEqual([]);
});

test("the tool's own row edit, heard back, leaves the new row picked and writes no second step", async () => {
  const { changeProject, record } = await openFromBlock(toolProject([DO_5, LA_4]));
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));

  await changeProject(toolProject([DO_5, LA_4, HERTZ_392]));

  expect(screen.getByRole('group', { name: 'Row 392 Hz' })).toBeTruthy();
  expect(record.applied).toHaveLength(1);
});

test('when the tool block is deleted, the tool says so and keeps its rows', async () => {
  const { changeProject, record } = await openFromBlock(toolProject([DO_5, LA_4]));

  await changeProject(makeProject());
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));

  expect(screen.getByRole('status').textContent).toBe(
    'The phrase maker block was deleted, so row changes now stay in this window.',
  );
  expect(rowNames()).toEqual(['do 5', 'la 4', '392 Hz']);
  expect(record.applied).toEqual([]);
});
