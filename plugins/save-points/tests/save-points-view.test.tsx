// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn } from '@rbs/kernel';
import type { EditStep, Project, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import { startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import type { SavePoint } from '../save-point';
import english from '../text/en.json' with { type: 'json' };
import { SavePointsView } from '../tools/save-points-view';

// The tests keep save points in a plain map instead of the browser's database.
const stored = new Map<string, SavePoint[]>();
const SAVE_FILE = new Uint8Array([1, 2, 3]);
function changed(projectId: string, savePoints: SavePoint[]): Promise<SavePoint[]> {
  stored.set(projectId, savePoints);
  return Promise.resolve(savePoints);
}
vi.mock('../save-point-database', () => ({
  openSavePointStorage: () =>
    Promise.resolve({
      list: (projectId: string) => Promise.resolve(stored.get(projectId) ?? []),
      add: (savePoint: SavePoint) => {
        const { projectId } = savePoint;
        return changed(projectId, [savePoint, ...(stored.get(projectId) ?? [])]);
      },
      rename: (projectId: string, id: string, name: string) => {
        const savePoints = stored.get(projectId) ?? [];
        return changed(
          projectId,
          savePoints.map((old) => (old.id === id ? { ...old, name } : old)),
        );
      },
      remove: (projectId: string, id: string) => {
        const savePoints = stored.get(projectId) ?? [];
        return changed(
          projectId,
          savePoints.filter((old) => old.id !== id),
        );
      },
      readSaveFile: () => Promise.resolve(SAVE_FILE),
    }),
}));

afterEach(() => {
  cleanup();
  stored.clear();
});

const findEnglish = makeFindWords({ 'save-points': english });

const TOOL_WINDOW: ToolWindow = makeToolWindowStandIn();

const PROJECT: Project = {
  ...EMPTY_PROJECT,
  stacks: [{ top: 'b1', x: 0, y: 0 }],
  blocks: { b1: { name: 'logic.start' } },
};

async function showSavePoints() {
  const applied: EditStep[] = [];
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.announce = () => undefined;
  base.notify = () => undefined;
  base.program = { ...base.program, read: () => PROJECT, apply: (step) => applied.push(step) };
  base.files.saveFile = () => Promise.resolve(SAVE_FILE);
  base.files.readFile = () => Promise.resolve({ project: PROJECT });
  const kernel = await startWithBase(
    [{ info, load: () => Promise.resolve(contents) }],
    [info.name],
    base,
  );
  render(<SavePointsView api={kernel.apiFor('save-points')} toolWindow={TOOL_WINDOW} />);
  return { applied };
}

async function makeSavePointNamed(name: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Make a save point' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText(name);
}

test('with no save points yet, the tool says so', async () => {
  await showSavePoints();

  expect(await screen.findByText(/No save points yet/)).not.toBeNull();
});

test('a new save point shows in the list with its name and block count, and is kept', async () => {
  await showSavePoints();

  await makeSavePointNamed('verse done');

  expect(screen.getByText('Blocks: 1')).not.toBeNull();
  expect(stored.get('p1')?.map((savePoint) => savePoint.name)).toEqual(['verse done']);
});

test('restore applies one undoable edit step', async () => {
  const { applied } = await showSavePoints();
  await makeSavePointNamed('verse done');

  fireEvent.click(screen.getByRole('button', { name: 'Restore verse done' }));

  await vi.waitFor(() => {
    expect(applied.map((step) => step.label)).toEqual(['save-points.restoreStep']);
  });
});

test('delete asks first, then takes the save point away', async () => {
  await showSavePoints();
  await makeSavePointNamed('verse done');

  fireEvent.click(screen.getByRole('button', { name: 'Delete verse done' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

  expect(await screen.findByText(/No save points yet/)).not.toBeNull();
  expect(stored.get('p1')).toEqual([]);
});

test('rename gives the save point a new name', async () => {
  await showSavePoints();
  await makeSavePointNamed('verse done');

  fireEvent.click(screen.getByRole('button', { name: 'Rename verse done' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'verse and chorus' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('verse and chorus')).not.toBeNull();
});

test('Make a save point is the main action, and the status line says how many are kept', async () => {
  await showSavePoints();

  expect(screen.getAllByRole('button')[0]?.textContent).toBe('Make a save point');
  expect(screen.getByRole('status').textContent).toMatch(/\d+/);
});

test('the box for a name takes only as much as fits in the list', async () => {
  await showSavePoints();
  fireEvent.click(await screen.findByRole('button', { name: 'Make a save point' }));

  expect(screen.getByRole('textbox')).toHaveProperty('maxLength', 100);
});
