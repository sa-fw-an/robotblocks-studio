import type { BlockId, Change, ProjectBlock } from '@rbs/plugin-api';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import { vi } from 'vitest';
import { makeFindWords } from '../../../base/kernel/tests/find-words';
import english from '../../../plugins/song-timeline/text/en.json' with { type: 'json' };
import { TimelineView } from '../../../plugins/song-timeline/tools/timeline-view';
import { openProject, startTestBase } from './test-base';

type Blocks = Record<BlockId, ProjectBlock>;

/** How wide a box of one bar is drawn when the frame has no width, as in these tests. */
const BAR_PIXELS = 90;

/** A `do` block of the action with this name. */
export function part(name: string, next?: BlockId): ProjectBlock {
  return { name: 'logic.do', slots: { name }, ...(next === undefined ? {} : { next }) };
}

/** An action with this name that plays one whole note, so one bar. The ids of its blocks start with `id`. */
export function wholeBar(id: BlockId, name: string): Blocks {
  return {
    [id]: { name: 'logic.action', slots: { name }, inside: { do: `${id}n` } },
    [`${id}n`]: {
      name: 'music.note',
      slots: { value: { top: 1, bottom: 1 } },
      inside: { do: `${id}p` },
    },
    [`${id}p`]: { name: 'music.pitch' },
  };
}

/** A Start that plays intro, verse and chorus, a bar each. */
export function threeParts(): Blocks {
  return {
    s1: { name: 'logic.start', inside: { do: 'd1' } },
    ...{ d1: part('intro', 'd2'), d2: part('verse', 'd3'), d3: part('chorus') },
    ...{ ...wholeBar('a1', 'intro'), ...wholeBar('a2', 'verse'), ...wholeBar('a3', 'chorus') },
  };
}

function fileOf(blocks: Blocks): string {
  const tops = ['logic.start', 'logic.action'];
  const stacks = Object.keys(blocks)
    .filter((id) => tops.includes(blocks[id]?.name ?? ''))
    .map((top, index) => ({ top, x: index * 300, y: 0 }));
  const file = {
    ...{ format: 1, id: 'p_timeline', title: '', app: '0.16.2', plugins: [], settings: {} },
    ...{ created: '', modified: '', pluginData: {}, assets: [], blocks, stacks },
  };
  return JSON.stringify(file);
}

/** Waits until edits have rested and the song is read again. */
export async function settle(milliseconds = 500): Promise<void> {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds));
}

/** Shows the tool on a real project of these blocks. `otherEdits` changes it as another person would. */
export async function showTimeline(blocks: Blocks) {
  const shown: BlockId[] = [];
  const close = vi.fn();
  const notUsed = () => undefined;
  const base = await startTestBase(['logic', 'music', 'tools', 'song-timeline'], [], {
    toolWindows: {
      ...{ openTool: notUsed, showPalette: notUsed, openSettings: notUsed },
      showBlock: (id: BlockId) => shown.push(id),
    },
  });
  openProject(base, fileOf(blocks));
  const own = base.kernel.apiFor('song-timeline');
  const playFrom = vi.fn(() => Promise.resolve(true));
  const api = {
    ...own,
    text: { ...own.text, find: makeFindWords(english) },
    actions: { ...own.actions, playFrom },
  };
  render(<TimelineView api={api} toolWindow={{ ...makeToolWindowStandIn(), close }} />);
  await settle();
  const otherEdits = async (changes: Change[]) => {
    await act(async () => {
      base.program.apply({ label: 'other', source: 'user', changes, focus: [] });
      await Promise.resolve();
    });
  };
  /** The actions the first Start's `do` blocks play, top to bottom, as the blocks say it. */
  const playedParts = () => {
    const project = base.program.read();
    const names: string[] = [];
    for (let id = project.blocks.s1?.inside?.do; id !== undefined; id = project.blocks[id]?.next) {
      const block = project.blocks[id];
      const name = block?.slots?.name;
      names.push(typeof name === 'string' ? name : String(block?.name));
    }
    return names;
  };
  return { playFrom, base, api, shown, close, otherEdits, playedParts };
}

/** The boxes, left to right, as a screen reader says them. */
export function boxNames(): string[] {
  return screen.queryAllByRole('gridcell').map((cell) => cell.getAttribute('aria-label') ?? '');
}

export function boxCalled(name: string | RegExp): HTMLElement {
  return screen.getByRole('gridcell', { name });
}

export function pressButton(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

export function statusWords(): string {
  return screen.getByRole('status').textContent;
}

type Pointer = { pointerId?: number; pointerType?: string };

/** Presses a box and moves the pointer by this many bars, without letting go. */
export function startDrag(name: string | RegExp, bars: number, pointer: Pointer = {}): void {
  const event = { button: 0, isPrimary: true, pointerId: 1, ...pointer };
  const box = boxCalled(name);
  const from = Number.parseFloat(box.style.left) + BAR_PIXELS / 2;
  fireEvent.pointerDown(box, { ...event, clientX: from });
  fireEvent.pointerMove(window, { ...event, clientX: from + (bars * BAR_PIXELS) / 2 });
  fireEvent.pointerMove(window, { ...event, clientX: from + bars * BAR_PIXELS });
}

export function letGo(): void {
  fireEvent.pointerUp(window, { button: 0, isPrimary: true, pointerId: 1 });
}
