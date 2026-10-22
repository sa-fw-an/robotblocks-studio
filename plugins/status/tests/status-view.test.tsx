// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, ThreadStatus, ToolWindow } from '@rbs/plugin-api';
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
  openedFrom: undefined,
  mode: 'floating',
  saved: undefined,
  save: () => undefined,
  setUnsavedWork: () => undefined,
  close: () => undefined,
};

// The engine's thread list, which a test changes between screen refreshes.
async function showStatus(threads: { now: ThreadStatus[] }) {
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.engine = { ...base.engine, listThreads: () => threads.now };
  const tools = { name: 'tools', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      { info: { ...tools, needs: [] }, load: () => Promise.resolve({}) },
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
