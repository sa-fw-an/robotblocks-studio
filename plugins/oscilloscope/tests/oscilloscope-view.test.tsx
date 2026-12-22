// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, makeToolWindowStandIn, startPlugins } from '@rbs/kernel';
import type { CatalogEntry } from '@rbs/kernel';
import { PLUGIN_API_VERSION, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue, PluginContents, ThreadStatus, ToolWindow } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import { OscilloscopeView } from '../oscilloscope-view';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function standIn(name: string, start?: PluginContents['start']): CatalogEntry {
  const label = { name, version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  return { info: { ...label, needs: [] }, load: () => Promise.resolve({ start }) };
}

function findEnglish(fullKey: string): string {
  let found: PlainValue = { oscilloscope: english };
  for (const part of fullKey.split('.')) {
    if (!isPlainObject(found)) return fullKey;
    found = found[part] ?? fullKey;
  }
  return typeof found === 'string' ? found : fullKey;
}

const TOOL_WINDOW: ToolWindow = makeToolWindowStandIn();

// A running thread whose turtle's pen has a hue of its own: 10 for turtle 1, 30 for turtle 3.
function threadWithPen(id: number): ThreadStatus {
  const penColor = { hue: id * 10, shade: 50, grey: 100 };
  const stack = `s${String(id)}`;
  return { id, name: '', stack, home: stack, time: 0, fields: { 'turtle.penColor': penColor } };
}

// Shows the tool with a stand-in scope that counts how often the waves are read. These threads have sounded.
async function showOscilloscope(threads: number[] = [1], hasStart = true) {
  const reads = { count: 0, plays: 0 };
  const scope = {
    readWaves: () => {
      reads.count += 1;
      return threads.map((thread) => ({ thread, wave: new Float32Array(8) }));
    },
  };
  const base = makeBaseStandIns();
  base.findText = findEnglish;
  base.tools = {
    ...base.tools,
    play: () => {
      reads.plays += 1;
      return Promise.resolve(hasStart);
    },
  };
  base.engine = { ...base.engine, listThreads: () => threads.map(threadWithPen) };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      standIn('tools'),
      standIn('stage', (api) => {
        api.services.provide('stage.picture', {
          colorToCss: ({ hue }: { hue: number }) => `hue ${String(hue)}`,
        });
      }),
      standIn('sound', (api) => {
        api.services.provide('sound.scope', scope);
      }),
    ],
    chosen: [info.name, 'stage'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
  render(<OscilloscopeView api={kernel.apiFor('oscilloscope')} toolWindow={TOOL_WINDOW} />);
  return reads;
}

function pickTurtles(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: /Turtles to show/ }));
  fireEvent.click(screen.getByRole('option', { name }));
}

function waitFrames(): void {
  act(() => {
    vi.advanceTimersByTime(100);
  });
}

test('the tool reads the sound going out on every screen frame, and Pause stops reading it', async () => {
  vi.useFakeTimers();
  const reads = await showOscilloscope();
  waitFrames();
  expect(reads.count).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  const readsWhenPaused = reads.count;
  waitFrames();

  expect(screen.getByRole('button', { name: 'Pause' }).getAttribute('aria-pressed')).toBe('true');
  expect(reads.count).toBe(readsWhenPaused);
});

test('Zoom out is off at the whole wave, and on again after zooming in', async () => {
  await showOscilloscope();
  const zoomOutButton = screen.getByRole('button', { name: 'Zoom out' });
  for (let press = 0; press < 10; press++) fireEvent.click(zoomOutButton);
  expect(zoomOutButton).toHaveProperty('disabled', true);

  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));

  expect(zoomOutButton).toHaveProperty('disabled', false);
});

test('the tool shows one wave for each turtle that has sounded', async () => {
  vi.useFakeTimers();
  await showOscilloscope([1, 3]);

  waitFrames();

  const waves = screen.getAllByRole('img');
  expect(waves.map((wave) => wave.getAttribute('aria-label'))).toEqual([
    "The wave of turtle 1's sound now",
    "The wave of turtle 3's sound now",
  ]);
});

test('before any turtle sounds, the tool says how to see a wave', async () => {
  vi.useFakeTimers();
  await showOscilloscope([]);

  waitFrames();

  expect(screen.queryAllByRole('img')).toEqual([]);
  expect(screen.getByText(/Play the project to see a wave/)).toBeTruthy();
});

// A canvas that takes every drawing and shows nothing, as this page has no real canvas.
const BLANK_CONTEXT = {
  fillRect: () => undefined,
  beginPath: () => undefined,
  lineTo: () => undefined,
  stroke: () => undefined,
};

test('picking a turtle shows its wave alone, and All turtles shows every wave again', async () => {
  vi.useFakeTimers();
  await showOscilloscope([1, 3]);
  waitFrames();

  pickTurtles('Turtle 3');
  expect(screen.getAllByRole('img').map((wave) => wave.getAttribute('aria-label'))).toEqual([
    "The wave of turtle 3's sound now",
  ]);

  pickTurtles('All turtles');
  expect(screen.getAllByRole('img')).toHaveLength(2);
});

test('with one turtle sounding there is no list to pick from', async () => {
  vi.useFakeTimers();
  await showOscilloscope([1]);

  waitFrames();

  expect(screen.queryByRole('button', { name: /Turtles to show/ })).toBeNull();
});

test('each wave is drawn in its own turtle’s pen colour', async () => {
  vi.useFakeTimers();
  const strokes: string[] = [];
  const context = {
    ...BLANK_CONTEXT,
    strokeStyle: '',
    stroke() {
      strokes.push(this.strokeStyle);
    },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  await showOscilloscope([1, 3]);

  // The first frames find the turtles, and the next draw them.
  waitFrames();
  waitFrames();

  expect(strokes).toContain('hue 10');
  expect(strokes).toContain('hue 30');
});

test('paused, the tool draws the waves once on each zoom, reading the theme colours once for all', async () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    BLANK_CONTEXT as unknown as CanvasRenderingContext2D,
  );
  await showOscilloscope([1, 3]);
  waitFrames();
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  waitFrames();
  // Finding a button reads styles too, so it is found before counting.
  const zoomInButton = screen.getByRole('button', { name: 'Zoom in' });
  const readStyle = vi.spyOn(window, 'getComputedStyle');

  fireEvent.click(zoomInButton);
  waitFrames();

  expect(readStyle).toHaveBeenCalledTimes(1);
});

test('Play comes first and plays the project, as the main Play button does', async () => {
  const reads = await showOscilloscope();

  const play = screen.getByRole('button', { name: 'Play' });
  fireEvent.click(play);

  expect(screen.getAllByRole('button')[0]).toBe(play);
  expect(reads.plays).toBe(1);
});

test('when nothing starts on Play, the status line says what to add', async () => {
  await showOscilloscope([], false);

  fireEvent.click(screen.getByRole('button', { name: 'Play' }));

  expect(await screen.findByText(/Nothing starts on Play yet/)).toBeTruthy();
});
