// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { EditStep, Project, ToolDefinition, ToolProps } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { showWindow } from './window-setup';
import { SEA_WITH_PIECES } from './sea-pieces';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The net tool's words, as its text file would hold them.
const NET_WORDS = { done: 'Done', keep: 'Keep a knot', untie: 'Untie it', make: 'Make a net' };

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

// A tool that shows the work it kept, and can keep some or close itself.
function NetView({ api, toolWindow }: ToolProps) {
  const { savedWork } = toolWindow;
  const buttons = [
    {
      words: NET_WORDS.keep,
      act: () => {
        toolWindow.saveWork('knot');
      },
    },
    {
      words: NET_WORDS.untie,
      act: () => {
        toolWindow.saveWork('no knot');
      },
    },
    {
      words: NET_WORDS.make,
      act: () => {
        toolWindow.saveWork('made', makeNet(api.program.read()));
      },
    },
    {
      words: NET_WORDS.done,
      act: () => {
        toolWindow.close();
      },
    },
  ];
  return (
    <div>
      <p>{`net from ${toolWindow.openedFrom ?? 'nowhere'}`}</p>
      <p>{`kept ${savedWork === undefined ? 'nothing' : JSON.stringify(savedWork)}`}</p>
      {buttons.map(({ words, act: press }) => (
        <button key={words} type="button" onClick={press}>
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
