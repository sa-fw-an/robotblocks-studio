// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type {
  PlainValue,
  PluginApi,
  Project,
  ProjectBlock,
  ThreadStatus,
  ToolWindow,
} from '@rbs/plugin-api';
import type { FoundBlock } from '../../tools/services';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import info from '../plugin';
import { StatusView } from '../status-view';
import english from '../text/en.json' with { type: 'json' };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function findEnglish(fullKey: string): string {
  let found: PlainValue = { status: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

const TOOL_WINDOW: ToolWindow = {
  openedFrom: 'tool1',
  mode: 'floating',
  saved: undefined,
  save: () => undefined,
  setUnsavedWork: () => undefined,
  close: () => undefined,
};

function projectOf(blocks: Record<string, ProjectBlock>): Project {
  const project = { format: 1, id: 'p1', title: '', created: '', modified: '', app: '' };
  return { ...project, plugins: [], settings: {}, pluginData: {}, assets: [], stacks: [], blocks };
}

// The blocks inside the status block, as the tools service lists them, and every block they plug in.
type Setup = { inside: FoundBlock[]; blocks: Record<string, ProjectBlock> };

// The engine's thread list, which a test changes between screen refreshes.
async function showStatus(
  threads: { now: ThreadStatus[] },
  setup: Setup = { inside: [], blocks: {} },
) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.engine = { ...base.engine, listThreads: () => threads.now };
  base.program = { ...base.program, read: () => projectOf(setup.blocks) };
  const tools = { name: 'tools', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const listSetup = () => setup.inside;
  const start = (api: PluginApi) => {
    api.services.provide('tools', { listSetup });
  };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      { info: { ...tools, needs: [] }, load: () => Promise.resolve({ start }) },
    ],
    chosen: [info.name],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  render(<StatusView api={kernel.apiFor('status')} toolWindow={TOOL_WINDOW} />);
}

const DRUMMER: ThreadStatus = {
  id: 1,
  name: 'drummer',
  stack: 's1',
  home: 's1',
  time: 2.25,
  fields: { 'music.tempo': null, 'music.lastPitch': { name: 'sol', octave: 4 }, 'other.speed': 3 },
};

test('with nothing running, the tool says so', async () => {
  await showStatus({ now: [] });

  expect(screen.getByText(/Nothing is running/)).not.toBeNull();
});

test('each running thread is a row, with its run time and the fields plugins list in showInStatus', async () => {
  await showStatus({ now: [DRUMMER] });

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  const cells = screen.getAllByRole('cell').map((cell) => cell.textContent);
  expect(headers).toEqual(['Turtle', 'Time (s)', 'Tempo', 'Last pitch', 'speed']);
  expect(screen.getByRole('rowheader').textContent).toBe('drummer');
  expect(cells).toEqual(['2.3', '–', 'sol 4', '3']);
});

test('the table follows the run a few times a second', async () => {
  vi.useFakeTimers();
  const threads = { now: [DRUMMER] };
  await showStatus(threads);

  threads.now = [{ ...DRUMMER, fields: { 'music.tempo': 120 } }];
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2.3', '120']);
});

function printOf(id: string, plugged: string): FoundBlock {
  return { id, block: { name: 'logic.print', slots: { value: { block: plugged } } } };
}

const PICKED: Setup = {
  inside: [printOf('p1', 'v1'), printOf('p2', 'v2'), printOf('p3', 'value3')],
  blocks: {
    v1: { name: 'logic.get', slots: { name: 'Score' } },
    v2: { name: 'turtle.x' },
    value3: { name: 'music.current-pitch' },
  },
};

test('the print blocks inside the status block pick the columns: a variable, x and the last pitch', async () => {
  await showStatus({ now: [DRUMMER] }, PICKED);

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
  expect(headers).toEqual(['Turtle', 'Time (s)', 'Score', 'x', 'Last pitch']);
});

test('the picked columns follow the run while it plays', async () => {
  vi.useFakeTimers();
  const threads = { now: [{ ...DRUMMER, fields: { 'logic.score': 1, 'turtle.x': 0 } }] };
  await showStatus(threads, PICKED);

  threads.now = [{ ...DRUMMER, fields: { 'logic.score': 4, 'turtle.x': 50 } }];
  act(() => {
    vi.advanceTimersByTime(300);
  });

  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    '2.3',
    '4',
    '50',
    '',
  ]);
});
