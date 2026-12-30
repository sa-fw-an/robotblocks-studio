// @vitest-environment happy-dom
import { useState } from 'react';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { PluginContents, ToolDefinition, ToolProps } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';
import { fakePhoneScreen } from './window-fakes';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// The net tool's words, as its text file would hold them.
const NET_WORDS = { start: 'Start a grid', done: 'Done' };

// A tool that shows what its window told it, and can mark unsaved work or close itself.
function NetView({ api, toolWindow }: ToolProps) {
  return (
    <div>
      <p>{`net from ${toolWindow.openedFrom ?? 'nowhere'}`}</p>
      <p>{typeof api.program.read === 'function' ? 'has api' : 'no api'}</p>
      <button
        type="button"
        onClick={() => {
          toolWindow.setUnsavedWork(true);
        }}
      >
        {NET_WORDS.start}
      </button>
      <button
        type="button"
        onClick={() => {
          toolWindow.close();
        }}
      >
        {NET_WORDS.done}
      </button>
    </div>
  );
}

// Like a real tool, it reads the block it was opened from once, when it is first drawn.
function KeeperView({ toolWindow }: ToolProps) {
  const [block] = useState(toolWindow.openedFrom);
  return (
    <div>
      <p>{`keeper for ${block ?? 'nowhere'}`}</p>
      <button
        type="button"
        onClick={() => {
          toolWindow.setUnsavedWork(true);
        }}
      >
        {NET_WORDS.start}
      </button>
    </div>
  );
}

function byTarget(target: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-rbs-target="${target}"]`);
  if (element === null) throw new Error(`Nothing has the target ${target}`);
  return element;
}

function BrokenView(): never {
  throw new Error('This tool is broken');
}

const NET: ToolDefinition = {
  name: 'net',
  title: 'sea.net',
  icon: 'grid',
  view: NetView,
  minWidth: 200,
  minHeight: 120,
};
const CRAB: ToolDefinition = { ...NET, name: 'crab', title: 'sea.crab', view: BrokenView };
const KEEPER: ToolDefinition = { ...NET, name: 'keeper', title: 'sea.keeper', view: KeeperView };
// A tool that first opens docked starts in the side panel.
const HARBOUR: ToolDefinition = {
  ...NET,
  name: 'harbour',
  title: 'sea.harbour',
  description: 'sea.tide',
  color: 'sea.waves',
  opensDocked: true,
};
const SEA_WITH_TOOLS: PluginContents = {
  ...SEA_WITH_PIECES,
  tools: [NET, CRAB, KEEPER, HARBOUR],
};

async function showWithTools() {
  const shown = await showWindow({ contents: SEA_WITH_TOOLS });
  const open = (tool: string, openedFrom?: string) => {
    act(() => {
      shown.toolStore.open(tool, { openedFrom });
    });
  };
  return { ...shown, open };
}

test('a tool opens as a dialog that takes focus, with its api and its window', async () => {
  const shown = await showWithTools();

  shown.open('sea.net', 'b7');

  const dialog = screen.getByRole('dialog', { name: 'Net' });
  expect(document.activeElement).toBe(dialog);
  expect(within(dialog).getByText('net from b7')).toBeTruthy();
  expect(within(dialog).getByText('has api')).toBeTruthy();
});

test('a window whose tool is gone closes', async () => {
  const shown = await showWithTools();

  shown.open('sea.gone');

  expect(shown.toolStore.read()).toEqual([]);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Escape closes the focused tool window and gives focus back to what opened it', async () => {
  const shown = await showWithTools();
  const opener = screen.getByRole('button', { name: 'Settings' });
  opener.focus();
  shown.open('sea.net');

  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Net' }), { key: 'Escape' });

  expect(screen.queryByRole('dialog', { name: 'Net' })).toBeNull();
  expect(document.activeElement).toBe(opener);
});

test('closing a tool with unsaved work asks first; No keeps it open, Yes closes it', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  fireEvent.click(screen.getByRole('button', { name: 'Start a grid' }));

  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.getByText('Close Net without making blocks?')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep open' }));
  expect(screen.getByRole('dialog', { name: 'Net' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  // The question's Yes is the last Close button in the window.
  const closeButtons = screen.getAllByRole('button', { name: 'Close' });
  fireEvent.click(closeButtons[closeButtons.length - 1] ?? document.body);
  expect(screen.queryByRole('dialog', { name: 'Net' })).toBeNull();
});

test('two tools are open together, and the one clicked last is on top', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  shown.open('sea.crab');
  const net = screen.getByRole('dialog', { name: 'Net' });
  const crab = screen.getByRole('dialog', { name: 'Crab' });

  fireEvent.pointerDown(net);

  expect(Number(net.style.zIndex)).toBeGreaterThan(Number(crab.style.zIndex));
});

test('a window brought to the front stays where it is, so a finger on its close button still lands there', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  shown.open('sea.crab');
  const net = screen.getByRole('dialog', { name: 'Net' });
  const before = { top: net.style.top, start: net.style.insetInlineStart };

  fireEvent.pointerDown(net);

  expect({ top: net.style.top, start: net.style.insetInlineStart }).toEqual(before);
});

test('a tool that throws says so, with Reopen, Close and Copy error details, and the window keeps working', async () => {
  const shown = await showWithTools();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);

  shown.open('sea.crab');

  const dialog = screen.getByRole('dialog', { name: 'Crab' });
  expect(within(dialog).getByRole('alert').textContent).toContain('This tool stopped working.');
  expect(within(dialog).getByRole('button', { name: 'Reopen' })).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Copy error details' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
});

test('docking moves the window beside the side panels, and the choice is remembered', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  expect(screen.getByRole('dialog', { name: 'Net' }).dataset.mode).toBe('floating');

  fireEvent.click(screen.getByRole('button', { name: 'Dock beside the side panels' }));

  const docked = screen.getByRole('complementary', { name: 'Docked tools' });
  expect(within(docked).getByRole('dialog', { name: 'Net' })).toBeTruthy();
  expect(shown.userSettings.read()['app.toolWindows.desktop']).toEqual({
    'sea.net': { isDocked: true },
  });
});

test('docking a tool with unsaved work asks first, as its view starts again', async () => {
  const { open } = await showWithTools();
  open('sea.net');
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.start }));

  fireEvent.click(screen.getByRole('button', { name: 'Dock beside the side panels' }));
  const question = screen.getByRole('alertdialog', { name: 'Net' });
  fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('complementary', { name: 'Docked tools' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Dock beside the side panels' }));
  const askedAgain = screen.getByRole('alertdialog', { name: 'Net' });
  fireEvent.click(within(askedAgain).getByRole('button', { name: 'Dock beside the side panels' }));
  expect(screen.getByRole('complementary', { name: 'Docked tools' })).toBeTruthy();
});

test('a tool that first opens docked starts in the side panel until the user floats it', async () => {
  const shown = await showWithTools();
  shown.open('sea.harbour');
  const docked = screen.getByRole('complementary', { name: 'Docked tools' });
  expect(within(docked).getByRole('dialog', { name: 'Harbour' })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Float over the window' }));

  expect(screen.getByRole('dialog', { name: 'Harbour' }).dataset.mode).toBe('floating');
  expect(shown.userSettings.read()['app.toolWindows.desktop']).toEqual({
    'sea.harbour': { isDocked: false },
  });
});

test("the header shows the tool's coloured tile, its title and its one line", async () => {
  const shown = await showWithTools();
  shown.open('sea.harbour');
  const header = byTarget('tool.sea.harbour').querySelector('.rbs-tool-header');

  const tile = header?.querySelector<HTMLElement>('.rbs-tool-tile');
  expect(tile?.style.background).toBe('var(--block-sea-waves-fill)');
  expect(header?.querySelector('.rbs-tool-line')?.textContent).toBe('Tide');
});

test('maximize fills the workspace, and Ctrl+Shift+M brings it back', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  const dialog = screen.getByRole('dialog', { name: 'Net' });

  fireEvent.click(screen.getByRole('button', { name: 'Maximize' }));
  expect(dialog.dataset.maximized).toBe('true');
  expect(screen.getByRole('main', { name: 'Workspace' }).contains(dialog)).toBe(true);
  fireEvent.keyDown(dialog, { key: 'M', ctrlKey: true, shiftKey: true });

  expect(dialog.dataset.maximized).toBeUndefined();
});

test('a window opens as tall as its tool needs, from its smallest height up to the room below it', async () => {
  const shown = await showWithTools();

  shown.open('sea.net');

  const { style } = screen.getByRole('dialog', { name: 'Net' });
  expect([style.height, style.minHeight, style.maxHeight]).toEqual([
    '',
    'min(120px, 100%)',
    'calc(100% - 32px)',
  ]);
});

test('Alt and arrow keys move the window, and its place is stored for this layout', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  const dialog = screen.getByRole('dialog', { name: 'Net' });
  // happy-dom lays nothing out, so the layer is given a size.
  const layer = byTarget('tool.sea.net').parentElement ?? document.body;
  Object.defineProperty(layer, 'clientWidth', { value: 1000 });
  Object.defineProperty(layer, 'clientHeight', { value: 700 });
  Object.defineProperty(dialog, 'offsetHeight', { value: 250 });

  fireEvent.keyDown(dialog, { key: 'ArrowRight', altKey: true });
  fireEvent.keyDown(dialog, { key: 'ArrowDown', altKey: true, shiftKey: true });

  expect(shown.userSettings.read()['app.toolWindows.desktop']).toEqual({
    'sea.net': { place: { x: 32, y: 16, width: 420, height: 266 } },
  });
});

test('on a phone a tool is a full-screen sheet, and only the top one shows', async () => {
  fakePhoneScreen();
  const shown = await showWithTools();
  shown.open('sea.net');
  shown.open('sea.crab');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);

  // A hidden sheet has no accessible name, so it is found by its tour target.
  const net = byTarget('tool.sea.net');
  expect(net.dataset.mode).toBe('sheet');
  expect(net.hidden).toBe(true);
  expect(screen.getByRole('dialog', { name: 'Crab' }).hidden).toBe(false);
});

test('a phone sheet has no minimize button: it already fills the screen', async () => {
  fakePhoneScreen();
  const shown = await showWithTools();

  shown.open('sea.net');

  expect(screen.queryByRole('button', { name: 'Minimize' })).toBeNull();
});

test('a click on a second tool block draws the tool fresh for that block', async () => {
  const shown = await showWithTools();
  shown.open('sea.keeper', 'b1');

  shown.open('sea.keeper', 'b2');

  expect(screen.getByText('keeper for b2')).toBeTruthy();
});

test('with unsaved work, a click on another tool block asks first; Keep open keeps the work', async () => {
  const shown = await showWithTools();
  shown.open('sea.keeper', 'b1');
  fireEvent.click(screen.getByRole('button', { name: 'Start a grid' }));

  shown.open('sea.keeper', 'b2');
  expect(screen.getByText('keeper for b1')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep open' }));

  expect(screen.getByText('keeper for b1')).toBeTruthy();
  expect(shown.toolStore.read()[0]?.openedFrom).toBe('b1');
});

test('with unsaved work, saying yes to the question opens the tool fresh for the new block', async () => {
  const shown = await showWithTools();
  shown.open('sea.keeper', 'b1');
  fireEvent.click(screen.getByRole('button', { name: 'Start a grid' }));

  shown.open('sea.keeper', 'b2');
  // The question's Yes is the last Close button in the window.
  const closeButtons = screen.getAllByRole('button', { name: 'Close' });
  fireEvent.click(closeButtons[closeButtons.length - 1] ?? document.body);

  expect(screen.getByText('keeper for b2')).toBeTruthy();
  expect(shown.toolStore.read()[0]?.hasUnsavedWork).toBe(false);
});

test('leaving the page asks first only while a tool window holds unsaved work', async () => {
  const shown = await showWithTools();
  shown.open('sea.keeper', 'b1');
  const isAsking = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(isAsking()).toBe(false);

  fireEvent.click(screen.getByRole('button', { name: 'Start a grid' }));
  expect(isAsking()).toBe(true);

  act(() => {
    shown.toolStore.setUnsavedWork('sea.keeper', false);
  });
  expect(isAsking()).toBe(false);
});

test('opening an open tool from the Tools list keeps its view and work', async () => {
  const shown = await showWithTools();
  shown.open('sea.keeper', 'b1');

  shown.open('sea.keeper');

  expect(screen.getByText('keeper for b1')).toBeTruthy();
  expect(shown.toolStore.read()[0]?.openedFrom).toBe('b1');
});

test('a tool block clicked while the close question shows leaves the question as it was: Yes closes', async () => {
  const shown = await showWithTools();
  shown.open('sea.net', 'b1');
  fireEvent.click(screen.getByRole('button', { name: 'Start a grid' }));
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));

  shown.open('sea.net', 'b2');
  // The question's Yes is the last Close button in the window.
  const closeButtons = screen.getAllByRole('button', { name: 'Close' });
  fireEvent.click(closeButtons[closeButtons.length - 1] ?? document.body);

  expect(screen.queryByRole('dialog', { name: 'Net' })).toBeNull();
});
