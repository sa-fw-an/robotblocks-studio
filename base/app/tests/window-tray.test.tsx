// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { PluginContents, ToolDefinition } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const MINIMIZED_STAGE = { 'app.stageCard.desktop': { mode: 'minimized' } };

const CATCH = 'Catch';

// A tool with a box to type in, so a test can see it kept its work.
function NetView() {
  return <input aria-label={CATCH} />;
}

const NET: ToolDefinition = {
  name: 'net',
  title: 'sea.net',
  icon: 'grid',
  view: NetView,
  minWidth: 200,
  minHeight: 120,
};
const KEEPER: ToolDefinition = { ...NET, name: 'keeper', title: 'sea.keeper' };
const SEA_WITH_TOOLS: PluginContents = { ...SEA_WITH_PIECES, tools: [NET, KEEPER] };

async function showWithTools() {
  const shown = await showWindow({ contents: SEA_WITH_TOOLS });
  const open = (tool: string, openedFrom?: string) => {
    act(() => {
      shown.toolStore.open(tool, { openedFrom });
    });
  };
  return { ...shown, open };
}

function toolWindow(tool: string): HTMLElement {
  const frame = document.querySelector<HTMLElement>(`[data-rbs-target="tool.${tool}"]`);
  if (frame === null) throw new Error(`No window for ${tool}`);
  return frame;
}

function stageWindow(): HTMLElement {
  const stage = document.getElementById('rbs-stage');
  if (stage === null) throw new Error('The window has no stage');
  return stage;
}

// happy-dom draws nothing, so each layer the thumbnail copies is noted instead.
function watchDrawing(): HTMLCanvasElement[] {
  const drawn: HTMLCanvasElement[] = [];
  const drawImage = (layer: HTMLCanvasElement) => drawn.push(layer);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    // A stand-in with the one method the thumbnail uses.
    { drawImage } as unknown as CanvasRenderingContext2D,
  );
  return drawn;
}

function addLayer(name: string): HTMLCanvasElement {
  const layer = document.createElement('canvas');
  layer.width = 40;
  layer.height = 30;
  layer.dataset.layer = name;
  stageWindow().querySelector('.rbs-stage-frame')?.append(layer);
  return layer;
}

test('the tray shows only while a window is minimized', async () => {
  await showWindow();

  expect(screen.queryByRole('group', { name: 'Minimized windows' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Minimize the stage' }));

  expect(screen.getByRole('group', { name: 'Minimized windows' })).toBeTruthy();
});

test("the stage's chip shows a copy of every stage layer, bottom to top, drawn again when a run ends", async () => {
  const drawn = watchDrawing();
  const shown = await showWindow();
  const layers = [addLayer('backdrop'), addLayer('drawing')];

  fireEvent.click(screen.getByRole('button', { name: 'Minimize the stage' }));
  expect(drawn).toEqual(layers);
  shown.kernel.messages.send('run.stopped', null);

  // Messages arrive once the sender's step is done.
  await vi.waitFor(() => {
    expect(drawn).toEqual([...layers, ...layers]);
  });
});

test('a page that opens with the stage minimized leaves focus where it was', async () => {
  await showWindow({ stored: MINIMIZED_STAGE });

  const chip = screen.getByRole('button', { name: 'Bring back Stage' });

  expect(document.activeElement).not.toBe(chip);
  expect(stageWindow().inert).toBe(true);
});

test("the stage's chip brings the stage back as a window, with focus on it", async () => {
  await showWindow({ stored: MINIMIZED_STAGE });
  const tray = screen.getByRole('group', { name: 'Minimized windows' });

  fireEvent.click(within(tray).getByRole('button', { name: 'Bring back Stage' }));

  expect(stageWindow().dataset.mode).toBe('card');
  expect(document.activeElement).toBe(stageWindow());
  expect(screen.queryByRole('group', { name: 'Minimized windows' })).toBeNull();
});

test('a minimized tool keeps its work, and its chip brings it back with focus on it', async () => {
  const shown = await showWithTools();
  shown.open('sea.net', 'b1');
  const frame = toolWindow('sea.net');
  fireEvent.change(within(frame).getByLabelText(CATCH), { target: { value: 'three fish' } });
  const minimize = within(frame).getByRole('button', { name: 'Minimize' });
  minimize.focus();

  fireEvent.click(minimize);
  const chip = screen.getByRole('button', { name: 'Bring back Net' });
  expect(frame.dataset.minimized).toBe('true');
  expect(frame.inert).toBe(true);
  expect(document.activeElement).toBe(chip);
  fireEvent.click(chip);

  expect(frame.dataset.minimized).toBeUndefined();
  expect(document.activeElement).toBe(frame);
  expect(within(frame).getByLabelText(CATCH)).toHaveProperty('value', 'three fish');
});

test('several windows minimize to their own chips, and a restored one comes to the front', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  shown.open('sea.keeper');
  fireEvent.click(within(toolWindow('sea.net')).getByRole('button', { name: 'Minimize' }));
  fireEvent.click(within(toolWindow('sea.keeper')).getByRole('button', { name: 'Minimize' }));

  const tray = screen.getByRole('group', { name: 'Minimized windows' });
  expect(
    within(tray)
      .getAllByRole('button')
      .map((chip) => chip.textContent),
  ).toEqual(['Net', 'Keeper']);
  fireEvent.click(within(tray).getByRole('button', { name: 'Bring back Net' }));

  expect(shown.toolStore.read().at(-1)?.tool).toBe('sea.net');
});

test('Skip to stage brings a minimized stage back, with the focus in it', async () => {
  await showWindow({ stored: MINIMIZED_STAGE });

  fireEvent.click(screen.getByText('Skip to stage'));

  expect(screen.queryByRole('group', { name: 'Minimized windows' })).toBeNull();
  expect(document.activeElement).toBe(stageWindow());
});
