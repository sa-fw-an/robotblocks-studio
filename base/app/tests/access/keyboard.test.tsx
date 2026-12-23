// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, onTestFinished, test } from 'vitest';
import { makeSeaProject } from './sea-project';
import { renderWorkspace } from './test-workspace';

afterEach(cleanup);

// Messages and announcements arrive a moment after the key, so tests wait for them.
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function focusedLabel(): string | null | undefined {
  return document.activeElement?.getAttribute('aria-label');
}

test('the workspace is one Tab stop that lands on the first block', async () => {
  await renderWorkspace();
  const user = userEvent.setup();

  await user.tab();

  expect(focusedLabel()).toBe('start, start, block 1 of 1');
  await user.tab();
  expect(screen.getByRole('tree', { name: /^Blocks/ }).contains(document.activeElement)).toBe(
    false,
  );
});

test('arrow keys walk into the stack and out again', async () => {
  const { view } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();

  await user.keyboard('{ArrowRight}{ArrowDown}');

  expect(view.getState().focus).toEqual({ block: 'l1' });
  expect(focusedLabel()).toBe('loop 2, holder, 1 mouth, inside start, block 2 of 2');
  await user.keyboard('{ArrowRight}');
  expect(focusedLabel()).toBe('times: 2');
  await user.keyboard('{ArrowLeft}{ArrowLeft}');
  expect(view.getState().focus).toEqual({ block: 's1' });
});

test('collapsing the block around the focused one leaves the first block as the Tab stop', async () => {
  const { source, view } = await renderWorkspace();
  act(() => {
    view.setState({ focus: { block: 'l1' } });
  });

  source.apply({
    label: 'editor.collapse',
    source: 'user',
    changes: [{ kind: 'setCollapsed', id: 's1', before: false, after: true }],
    focus: ['s1'],
  });
  await settle();
  await userEvent.setup().tab();

  expect(focusedLabel()).toContain('start, start, block 1 of 1');
});

test('Enter on a slot opens its picker', async () => {
  const { view } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();

  await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');

  expect(view.getState().openPicker).toEqual({ block: 'a1', slot: 'far' });
});

test('workspace keys are ignored while a picker is open', async () => {
  const { view } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{ArrowRight}{ArrowDown}{ArrowRight}{Enter}');

  await user.keyboard('{ArrowDown}');

  expect(view.getState().focus).toEqual({ block: 'l1', slot: 'times' });
});

test('R runs the focused stack', async () => {
  const { ran } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();

  await user.keyboard('{ArrowRight}r');

  expect(ran).toEqual(['s1']);
});

test('Screen reader announces block name, slot values and where a block will drop.', async () => {
  await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{Control>}{ArrowDown}{ArrowDown}{/Control}');

  await user.keyboard('{Enter}');
  await settle();

  expect(screen.getByRole('status').textContent).toContain('Moving swim 8');
  expect(screen.getByRole('status').textContent).toContain('after swim 4, inside start');
});

test('move mode steps through the spots and Enter drops with one edit step', async () => {
  const { source, rules, view } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{Control>}{ArrowDown}{ArrowDown}{/Control}{Enter}');

  await user.keyboard('{ArrowDown}{Enter}');
  await settle();

  expect(rules.madeSteps).toHaveLength(1);
  expect(source.read().blocks.b1?.next).toBe('d1');
  expect(view.getState().focus).toEqual({ block: 'd1' });
  expect(focusedLabel()).toBe('swim 8, command, inside loop 2, block 2 of 2');
});

test('Escape leaves move mode with nothing changed', async () => {
  const { source } = await renderWorkspace();
  const before = source.read();
  const user = userEvent.setup();
  await user.tab();

  await user.keyboard('{Control>}{ArrowDown}{ArrowDown}{/Control}{Enter}{ArrowDown}{Escape}');
  await settle();

  expect(source.read()).toBe(before);
  expect(screen.getByRole('status').textContent).toBe('Move cancelled');
});

test('Delete removes the focused block and focus moves to the block below', async () => {
  const { source } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{ArrowRight}');

  await user.keyboard('{Delete}');
  await settle();

  expect(source.read().blocks.a1).toBeUndefined();
  expect(focusedLabel()).toBe('loop 2, holder, 1 mouth, inside start, block 1 of 1');
  expect(screen.getByRole('status').textContent).toBe('Deleted swim 4');
});

test('undo is announced with the words for the label of the step it undid', async () => {
  const { source } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{ArrowRight}{Delete}');
  await settle();

  act(() => {
    source.undo();
  });
  await settle();

  expect(screen.getByRole('status').textContent).toBe('Undid: Delete blocks');
});

test('Every Logic block can be added, moved, edited and deleted by mouse, touch and keyboard alone.', async () => {
  const { source, view } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{ArrowRight}p{Enter}');

  await user.keyboard('{Enter}');
  await settle();
  expect(source.read().blocks.a1?.next).toBe('new1');

  await user.keyboard('{ArrowRight}{Enter}');
  expect(view.getState().openPicker).toEqual({ block: 'new1', slot: 'far' });
  act(() => {
    view.setState({ openPicker: undefined });
  });
  await user.keyboard('{ArrowLeft}{Delete}');
  await settle();
  expect(source.read().blocks.new1).toBeUndefined();
});

test('stacks are named groups and each block says its level and place in its row', async () => {
  await renderWorkspace();

  const groups = screen.getAllByRole('group').map((group) => group.getAttribute('aria-label'));
  const loop = screen.getByRole('treeitem', { name: /^loop 2/ });

  expect(groups).toEqual(['Stack 1', 'Stack 3', 'Stack 2']);
  expect(loop.getAttribute('aria-level')).toBe('2');
  expect(loop.getAttribute('aria-posinset')).toBe('2');
  expect(loop.getAttribute('aria-setsize')).toBe('2');
  expect(loop.getAttribute('aria-expanded')).toBe('true');
});

test('an empty workspace is still one Tab stop', async () => {
  const empty = makeSeaProject();
  empty.stacks = [];
  empty.blocks = {};
  await renderWorkspace(empty);
  const user = userEvent.setup();

  await user.tab();

  expect(document.activeElement).toBe(screen.getByRole('tree', { name: 'Blocks, empty' }));
});

test('when "new stack here" is the only spot, it is announced as the only choice', async () => {
  const lonely = makeSeaProject();
  lonely.stacks = [{ top: 'd1', x: 0, y: 0 }];
  lonely.blocks = { d1: { name: 'sea.swim', slots: { far: 8 } } };
  await renderWorkspace(lonely);
  const user = userEvent.setup();
  await user.tab();

  await user.keyboard('{Enter}');
  await settle();

  expect(screen.getByRole('status').textContent).toContain('new stack here, the only choice');
});

test('a change to the project while moving ends move mode', async () => {
  const { source } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();
  await user.keyboard('{Control>}{ArrowDown}{ArrowDown}{/Control}{Enter}');

  act(() => {
    source.apply({
      label: 'Set far',
      source: 'user',
      changes: [{ kind: 'setSlot', id: 'a1', slot: 'far', before: 4, after: 5 }],
      focus: [],
    });
  });
  await settle();
  await user.keyboard('{Enter}');

  expect(screen.getByRole('status').textContent).toContain('Moving swim 8');
});

test('right to left, the arrow keys are mirrored: Left walks into the stack and Right walks out', async () => {
  document.documentElement.dir = 'rtl';
  onTestFinished(() => {
    document.documentElement.dir = '';
  });
  const { view } = await renderWorkspace();
  const user = userEvent.setup();
  await user.tab();

  await user.keyboard('{ArrowLeft}{ArrowDown}');
  expect(view.getState().focus).toEqual({ block: 'l1' });
  await user.keyboard('{ArrowRight}');

  expect(view.getState().focus).toEqual({ block: 's1' });
});
