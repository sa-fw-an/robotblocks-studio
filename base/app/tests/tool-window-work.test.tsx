// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type {
  EditStep,
  PluginApi,
  Project,
  ToolDefinition,
  ToolProps,
  ToolWindow,
} from '@rbs/plugin-api';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeWorkStep } from '../src/tools/tool-work';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The net tool's words, as its text file would hold them.
const NET_WORDS = {
  done: 'Done',
  keep: 'Keep a knot',
  untie: 'Untie it',
  make: 'Make a net',
  hold: 'Hold the net',
  letGo: 'Let go of the net',
};

function makeNet(project: Project): EditStep {
  const index = project.stacks.length;
  const id = `n${String(index)}`;
  return {
    label: 'sea.net',
    source: 'tool',
    changes: [
      { kind: 'addBlock', id, block: { name: 'sea.wave' } },
      { kind: 'addStack', index, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
}

// What each of the net tool's buttons does.
function netActions(api: PluginApi, toolWindow: ToolWindow): Record<string, () => void> {
  return {
    [NET_WORDS.keep]: () => {
      toolWindow.saveWork('knot');
    },
    [NET_WORDS.untie]: () => {
      toolWindow.saveWork('no knot');
    },
    [NET_WORDS.make]: () => {
      toolWindow.saveWork('made', makeNet(api.program.read()));
    },
    [NET_WORDS.hold]: () => {
      toolWindow.setUnsavedWork(true);
    },
    [NET_WORDS.letGo]: () => {
      toolWindow.setUnsavedWork(false);
    },
    [NET_WORDS.done]: () => {
      toolWindow.close();
    },
  };
}

// A tool that shows the work it kept and how often it was pressed since it was drawn, and can keep some or close itself.
function NetView({ api, toolWindow }: ToolProps) {
  const [presses, setPresses] = useState(0);
  const { savedWork } = toolWindow;
  return (
    <div>
      <p>{`net from ${toolWindow.openedFrom ?? 'nowhere'}`}</p>
      <p>{`kept ${savedWork === undefined ? 'nothing' : JSON.stringify(savedWork)}`}</p>
      <p>{`pressed ${String(presses)}`}</p>
      {Object.entries(netActions(api, toolWindow)).map(([words, press]) => (
        <button
          key={words}
          type="button"
          onClick={() => {
            setPresses(presses + 1);
            press();
          }}
        >
          {words}
        </button>
      ))}
    </div>
  );
}

const NET: ToolDefinition = {
  name: 'net',
  title: 'sea.net',
  view: NetView,
  minWidth: 200,
  minHeight: 120,
};

async function showWithTools() {
  const shown = await showWindow({ contents: { ...SEA_WITH_PIECES, tools: [NET] } });
  const open = (tool: string, openedFrom?: string) => {
    act(() => {
      shown.toolStore.open(tool, { openedFrom });
    });
  };
  return { ...shown, open };
}

test('a tool keeps its work for the tool block that opened it, and gets it back only from that block', async () => {
  const shown = await showWithTools();
  shown.open('sea.net', 'b7');
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.keep }));
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.done }));

  shown.open('sea.net', 'b8');
  expect(screen.getByText('kept nothing')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.done }));
  shown.open('sea.net', 'b7');

  expect(screen.getByText('kept "knot"')).toBeTruthy();
});

function kept(work: string): HTMLElement | null {
  return screen.queryByText(`kept ${work}`);
}

// The window hears of a project change just after it, so the test waits for that too.
async function changeProject(change: () => void): Promise<void> {
  await act(async () => {
    change();
    await Promise.resolve();
  });
}

test('a tool keeps its work in the project, so it is saved with it', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');

  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.keep }));

  expect(shown.project.read().pluginData).toEqual({
    app: { toolWork: { 'sea.net': { '': 'knot' } } },
  });
});

test('Undo takes the work back in the open tool, and Redo brings it again', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  await changeProject(() => {
    fireEvent.click(screen.getByRole('button', { name: NET_WORDS.keep }));
  });
  screen.getByRole('button', { name: NET_WORDS.keep }).focus();
  await changeProject(() => {
    shown.project.undo();
  });
  expect(kept('nothing')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Net' }));
  await changeProject(() => {
    shown.project.redo();
  });

  expect(kept('"knot"')).toBeTruthy();
});

test('work saved with an edit step is one undo step with it', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');

  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.make }));
  expect(shown.project.read().stacks).toHaveLength(1);
  expect(shown.project.read().pluginData).not.toEqual({});
  await changeProject(() => {
    shown.project.undo();
  });

  expect(shown.project.read().stacks).toEqual([]);
  expect(kept('nothing')).toBeTruthy();
});

test('saves with edit steps close together, like a drag, are one undo step', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  const pageTime = vi.spyOn(performance, 'now').mockReturnValue(0);

  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.make }));
  pageTime.mockReturnValue(100);
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.make }));
  expect(shown.project.read().stacks).toHaveLength(2);
  await changeProject(() => {
    shown.project.undo();
  });

  expect(shown.project.read().stacks).toEqual([]);
});

test('closing the tool joins its work into one undo step', async () => {
  const shown = await showWithTools();
  shown.open('sea.net');
  vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValueOnce(5000);
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.keep }));
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.untie }));
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.done }));

  shown.project.undo();

  expect(shown.project.read().pluginData).toEqual({});
  expect(shown.project.canUndo()).toBe(false);
});

test('another project opened under a tool shows that project’s work, not the last one’s', async () => {
  const shown = await showWithTools();
  shown.open('sea.net', 'b7');
  fireEvent.click(screen.getByRole('button', { name: NET_WORDS.keep }));

  await changeProject(() => {
    shown.program.open(shown.program.save());
  });

  expect(kept('nothing')).toBeTruthy();
  expect(screen.getByText('net from nowhere')).toBeTruthy();
});

// A room where someone else changes the net tool's work.
async function showShared() {
  const shown = await showWithTools();
  const shared = shown.program.share({ seq: 0, onWaiting: () => undefined });
  shown.open('sea.net');
  const press = (name: string) =>
    changeProject(() => {
      fireEvent.click(screen.getByRole('button', { name }));
    });
  const theyKeep = (work: string) =>
    changeProject(() => {
      const place = { tool: 'sea.net', openedFrom: undefined };
      const step = makeWorkStep(shown.project.read(), place, work, 'sea.net');
      shared.receive([{ isMine: false, step }]);
    });
  return { press, theyKeep };
}

test("another person's change to the work shows at once in a tool with nothing unsaved", async () => {
  const { theyKeep } = await showShared();

  await theyKeep('their knot');

  expect(kept('"their knot"')).toBeTruthy();
});

test("another person's changes wait while the tool holds unsaved work, then the newest shows", async () => {
  const { press, theyKeep } = await showShared();
  await press(NET_WORDS.hold);

  await theyKeep('their knot');
  await theyKeep('their second knot');
  expect(screen.getByText('pressed 1')).toBeTruthy();
  await press(NET_WORDS.letGo);

  expect(screen.getByText('pressed 0')).toBeTruthy();
  expect(kept('"their second knot"')).toBeTruthy();
});

test('work the tool saves itself takes the place of a change that waited', async () => {
  const { press, theyKeep } = await showShared();
  await press(NET_WORDS.hold);
  await theyKeep('their knot');

  await press(NET_WORDS.keep);
  await press(NET_WORDS.letGo);

  expect(screen.getByText('pressed 3')).toBeTruthy();
  expect(kept('"knot"')).toBeTruthy();
});
