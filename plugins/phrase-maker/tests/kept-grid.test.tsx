// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { EditStep, PlainValue, ProjectBlock, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeProject, makeToolProject } from './projects';
import { startPhraseMaker } from './start-phrase-maker';

afterEach(() => {
  cleanup();
});

async function showPhraseMaker(saved?: PlainValue) {
  const started = await startPhraseMaker(makeProject());
  const kept: PlainValue[] = [];
  const toolWindow: ToolWindow = {
    ...makeToolWindowStandIn(),
    savedWork: saved,
    saveWork: (value) => kept.push(value),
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

test('opened from the tools list, an added row and its marks come back when it opens again', async () => {
  const { kept } = await showPhraseMaker();
  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));
  fireEvent.click(screen.getByRole('button', { name: '392 Hz, note 2' }));
  cleanup();

  await showPhraseMaker(kept.at(-1));

  expect(isMarked('392 Hz, note 2')).toBe(true);
});

test('work kept by an older version, without its own rows, still opens with its marks', async () => {
  const columns = Array.from({ length: 7 }, (_unused, index) => ({
    value: index < 6 ? '1/4' : '1/2',
    marked: index === 0 ? [2] : [],
  }));
  const older = {
    setupValues: columns.map((column) => column.value),
    rows: ['pitch:ti:4', 'pitch:la:4', 'pitch:sol:4', 'pitch:mi:4', 'pitch:re:4', 'drum:snare'],
    hasLyrics: false,
    columns,
  };

  await showPhraseMaker(older);

  expect(isMarked('sol 4, note 1')).toBe(true);
});

test('a tool whose tool block was deleted keeps its rows and notes when it is drawn again', async () => {
  const inside: ProjectBlock[] = [
    { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 5 } } },
    { name: 'music.rhythm', slots: { count: 2, value: '1/8' } },
  ];
  const started = await startPhraseMaker(makeToolProject(inside));
  const kept: PlainValue[] = [];
  const toolWindow = (savedWork?: PlainValue): ToolWindow => ({
    ...makeToolWindowStandIn(),
    openedFrom: 't1',
    savedWork,
    saveWork: (value) => kept.push(value),
  });
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow()} />);
  started.shown.project = makeProject();
  fireEvent.click(screen.getByRole('button', { name: 'do 5, note 2' }));
  cleanup();

  render(<PhraseMakerView api={started.api} toolWindow={toolWindow(kept.at(-1))} />);

  expect(isMarked('do 5, note 2')).toBe(true);
});

// Looking at a tool must not change the project.
test('opening the window keeps nothing until a cell is clicked', async () => {
  const { kept } = await showPhraseMaker();

  expect(kept).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'sol 4, note 1' }));
  expect(kept).toHaveLength(1);
});

test('a new row is kept and written into the tool block in one step, so one undo takes back both', async () => {
  const started = await startPhraseMaker(makeToolProject([]));
  const saves: { step: EditStep | undefined }[] = [];
  const toolWindow: ToolWindow = {
    ...makeToolWindowStandIn(),
    openedFrom: 't1',
    saveWork: (_work, step) => saves.push({ step }),
  };
  render(<PhraseMakerView api={started.api} toolWindow={toolWindow} />);

  fireEvent.click(screen.getByRole('button', { name: 'Hertz' }));

  expect(saves.map(({ step }) => step?.label)).toEqual(['phrase-maker.steps.addRow']);
  expect(started.record.applied).toEqual([]);
});
