// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { descriptionOf, findBlock, mountEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// start → [a1, a2]; a misplaced tag t1 on its own.
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
    t1: { name: 'toy.tag' },
  },
  [
    { top: 'go', x: 0, y: 0 },
    { top: 't1', x: 400, y: 0 },
  ],
);

test('right-clicking a block opens its menu; Delete removes just that block', async () => {
  const mounted = await mountEditor(project);

  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(
    within(screen.getByRole('menu', { name: 'Block menu' })).getByRole('menuitem', {
      name: 'Delete',
    }),
  );

  expect(mounted.source.read().blocks.a1).toBeUndefined();
  expect(mounted.source.read().blocks.go?.inside?.do).toBe('a2');
});

test('Duplicate copies the block and the blocks below it as one new stack', async () => {
  const mounted = await mountEditor(project);

  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(3);
  });
  expect(Object.keys(mounted.source.read().blocks)).toHaveLength(6);
});

test('Duplicate puts the copy beside its stack, level with the block, so it covers nothing', async () => {
  const mounted = await mountEditor(project);
  const before = mounted.editor.layoutsFor(mounted.source.read());
  const startStack = before.find((stack) => stack.top === 'go');
  const stepBox = startStack?.boxes.find((box) => box.id === 'a1');
  if (startStack === undefined || stepBox === undefined)
    throw new Error('The start stack is not drawn');

  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(3);
  });
  const copy = mounted.source.read().stacks.at(-1);
  expect(copy?.x).toBeGreaterThan(startStack.x + startStack.width);
  expect(copy?.y).toBe(startStack.y + stepBox.y);
});

test('Take out just this block moves only it to a new stack beside, as one edit step', async () => {
  const mounted = await mountEditor(project);

  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Take out just this block' }));

  const after = mounted.source.read();
  expect(after.blocks.go?.inside?.do).toBe('a2');
  expect(after.stacks.map((stack) => stack.top)).toContain('a1');
  expect(after.blocks.a1?.next).toBeUndefined();
  mounted.source.undo();
  expect(mounted.source.read().blocks.go?.inside?.do).toBe('a1');
});

test('Take out just this block is not offered for a block with nothing below it', async () => {
  await mountEditor(project);

  fireEvent.contextMenu(findBlock('say hi'), { clientX: 20, clientY: 20 });

  expect(screen.queryByRole('menuitem', { name: 'Take out just this block' })).toBeNull();
});

test('a long press opens the block menu, for touch', async () => {
  vi.useFakeTimers();
  await mountEditor(project);

  fireEvent.pointerDown(findBlock('say hi'), {
    pointerId: 3,
    pointerType: 'touch',
    button: 0,
    clientX: 5,
    clientY: 5,
  });
  act(() => {
    vi.advanceTimersByTime(600);
  });

  expect(screen.getByRole('menu', { name: 'Block menu' })).toBeTruthy();
});

test('a pinch on empty space never opens the workspace menu, however long it lasts', async () => {
  vi.useFakeTimers();
  await mountEditor(project);
  const finger = { pointerType: 'touch', button: 0, clientY: 300 };

  fireEvent.pointerDown(screen.getByRole('tree', { name: /^Blocks/ }), {
    ...finger,
    pointerId: 5,
    clientX: 300,
  });
  fireEvent.pointerDown(screen.getByRole('tree', { name: /^Blocks/ }), {
    ...finger,
    pointerId: 6,
    clientX: 400,
  });
  act(() => {
    vi.advanceTimersByTime(600);
  });

  expect(screen.queryByRole('menu')).toBeNull();
});

test('copy and paste in the workspace add a copy with new ids as one edit step', async () => {
  const mounted = await mountEditor(project);
  fireEvent.contextMenu(findBlock('say hi'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy' }));
  await waitFor(() => {
    expect(mounted.editor.workspace.getState().clipboard).toBeDefined();
  });

  fireEvent.contextMenu(screen.getByRole('tree', { name: /^Blocks/ }), {
    clientX: 300,
    clientY: 300,
  });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Paste' }));

  await waitFor(() => {
    expect(mounted.source.read().stacks).toHaveLength(3);
  });
  expect(mounted.source.canUndo()).toBe(true);
  const pasted = mounted.source.read().stacks.at(-1);
  expect(pasted).toMatchObject({ x: 300, y: 300 });
  expect(pasted?.top).not.toBe('a2');
});

test('tapping a slot opens its picker, and a picked value is one edit step', async () => {
  const mounted = await mountEditor(project);

  fireEvent.click(screen.getByRole('button', { name: 'far: 1' }));
  const picker = screen.getByRole('dialog', { name: 'far' });
  fireEvent.click(within(picker).getByRole('button', { name: '7' }));
  fireEvent.click(within(picker).getByRole('button', { name: 'OK' }));

  expect(mounted.source.read().blocks.a1?.slots?.far).toBe(7);
  expect(screen.queryByRole('dialog', { name: 'far' })).toBeNull();
  mounted.source.undo();
  expect(mounted.source.read().blocks.a1?.slots?.far).toBe(1);
});

test('a "belongs inside" block shows a warning badge with its message', async () => {
  await mountEditor(project);

  fireEvent.click(
    within(findBlock('tag')).getByRole('button', {
      name: 'This works best inside a repeat block.',
    }),
  );

  expect(screen.getByRole('dialog', { name: 'Warning' }).textContent).toContain(
    'works best inside a repeat',
  );
});

test('tapping the warning badge again closes its message', async () => {
  await mountEditor(project);
  const badge = within(findBlock('tag')).getByRole('button');
  fireEvent.click(badge);

  fireEvent.pointerDown(badge);
  fireEvent.click(badge);

  expect(screen.queryByRole('dialog', { name: 'Warning' })).toBeNull();
});

test('a "belongs inside" warning is read after the block name, and its badge is no extra Tab stop', async () => {
  await mountEditor(project);

  const badge = within(findBlock('tag')).getByRole('button');

  expect(descriptionOf(findBlock('tag'))).toBe('This works best inside a repeat block.');
  expect(badge.tabIndex).toBe(-1);
});

test('Help shows the block help from its plugin text', async () => {
  await mountEditor(project);

  fireEvent.contextMenu(findBlock('say hi'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Help' }));

  expect(screen.getByRole('dialog', { name: 'Help' }).textContent).toContain('Says words.');
});

test('a press outside the help bubble and the open trash closes them', async () => {
  await mountEditor(project);
  fireEvent.contextMenu(findBlock('say hi'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Help' }));
  fireEvent.click(screen.getByRole('button', { name: 'Trash' }));
  expect(screen.getByRole('region', { name: 'Trash' })).toBeTruthy();

  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Trash' })).toBeNull();
});

test('a press outside a menu closes it and gives focus back', async () => {
  await mountEditor(project);
  const sayHi = findBlock('say hi');
  sayHi.focus();
  fireEvent.contextMenu(sayHi, { clientX: 20, clientY: 20 });
  expect(screen.getByRole('menu', { name: 'Block menu' })).toBeTruthy();

  fireEvent.pointerDown(document.body);

  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(sayHi);
});

test('every block menu item shows an icon beside its words', async () => {
  await mountEditor(project);

  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });

  const items = screen.getAllByRole('menuitem');
  expect(items.length).toBeGreaterThan(3);
  for (const item of items) {
    expect(item.querySelector('svg.rbs-icon')?.getAttribute('aria-hidden')).toBe('true');
  }
});

test('the workspace menu shows Tidy up with its icon', async () => {
  await mountEditor(project);

  fireEvent.contextMenu(screen.getByRole('tree', { name: /^Blocks/ }), {
    clientX: 300,
    clientY: 300,
  });

  const tidyUp = screen.getByRole('menuitem', { name: 'Tidy up' });
  expect(tidyUp.querySelector('svg.rbs-icon-tidy')).not.toBeNull();
});

test('Tidy up brings the view along, so the moved stacks stay in sight', async () => {
  const { editor } = await mountEditor(project);
  editor.workspace.setState({ camera: { x: -5000, y: -5000, zoom: 1 } });

  openWorkspaceMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Tidy up' }));

  expect(editor.workspace.getState().camera.x).toBeGreaterThan(-100);
});

test('the workspace corner buttons draw the window icons, hidden from screen readers', async () => {
  await mountEditor(project);

  for (const name of ['Select blocks', 'Trash', 'Show all blocks', 'Zoom out', 'Zoom in']) {
    const icon = screen.getByRole('button', { name }).querySelector('svg.rbs-icon');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  }
});

test("Show all blocks has an icon of its own, not full screen's corners", async () => {
  await mountEditor(project);

  const icon = screen.getByRole('button', { name: 'Show all blocks' }).querySelector('svg');

  expect(icon?.classList.contains('rbs-icon-showAll')).toBe(true);
});

test('the workspace menu leaves out Show all blocks, Undo and Redo, whose buttons always show', async () => {
  const mounted = await mountEditor(project);
  mounted.source.apply({
    label: 'editor.steps.move',
    source: 'user',
    changes: [{ kind: 'moveStack', top: 't1', before: { x: 400, y: 0 }, after: { x: 420, y: 0 } }],
    focus: [],
  });

  fireEvent.contextMenu(screen.getByRole('tree', { name: /^Blocks/ }), {
    clientX: 300,
    clientY: 300,
  });

  const words = screen.getAllByRole('menuitem').map((item) => item.textContent);
  expect(words).not.toContain('Show all blocks');
  expect(words).not.toContain('Undo');
  expect(words).not.toContain('Redo');
});

test('an empty workspace offers no Tidy up, as there is nothing to tidy', async () => {
  await mountEditor(makeToyProject({}, []));

  fireEvent.contextMenu(screen.getByRole('tree', { name: /^Blocks/ }), {
    clientX: 300,
    clientY: 300,
  });

  expect(screen.queryByRole('menuitem', { name: 'Tidy up' })).toBeNull();
});

function openWorkspaceMenu(): void {
  fireEvent.contextMenu(screen.getByRole('tree', { name: /^Blocks/ }), {
    clientX: 300,
    clientY: 300,
  });
}

test('Select blocks in the workspace menu turns select mode on', async () => {
  await mountEditor(project);
  openWorkspaceMenu();

  fireEvent.click(screen.getByRole('menuitem', { name: 'Select blocks' }));

  const button = screen.getByRole('button', { name: 'Select blocks' });
  expect(button.getAttribute('aria-pressed')).toBe('true');
});

test('Search blocks in the workspace menu goes to the search box, and the closing menu leaves the focus there', async () => {
  await mountEditor(project);
  openWorkspaceMenu();

  fireEvent.click(screen.getByRole('menuitem', { name: 'Search blocks' }));

  expect(document.activeElement).toBe(screen.getByRole('searchbox'));
});

test('Hide blocks in the workspace menu hides them, and then the menu only offers Show blocks', async () => {
  const mounted = await mountEditor(project);
  openWorkspaceMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Hide blocks' }));
  expect(mounted.editor.workspace.getState().isHidingBlocks).toBe(true);

  openWorkspaceMenu();
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Show blocks']);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show blocks' }));

  expect(mounted.editor.workspace.getState().isHidingBlocks).toBe(false);
});

function openMenuOn(name: string): string[] {
  fireEvent.contextMenu(findBlock(name), { clientX: 20, clientY: 20 });
  const menu = screen.getByRole('menu', { name: 'Block menu' });
  return within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent);
}

test('Play from here and Loop this part start the run at the block', async () => {
  const mounted = await mountEditor(project);

  openMenuOn('step 1');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Play from here' }));
  openMenuOn('step 1');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Loop this part' }));

  expect(mounted.playedFrom).toEqual([
    { block: 'a1', isLooping: false },
    { block: 'a1', isLooping: true },
  ]);
});

test('a Start block and a block in no Start stack have no Play from here', async () => {
  await mountEditor(project);

  for (const name of ['start', 'tag']) {
    const items = openMenuOn(name);
    expect(items).toContain('Duplicate');
    expect(items).not.toContain('Play from here');
    expect(items).not.toContain('Loop this part');
    fireEvent.keyDown(screen.getByRole('menu', { name: 'Block menu' }), { key: 'Escape' });
  }
});

test.each([
  ['Zoom in', 3],
  ['Zoom out', 0.25],
])('%s is off at its limit', async (name, limit) => {
  const mounted = await mountEditor(project);
  const button = screen.getByRole('button', { name });
  expect(button.getAttribute('aria-disabled')).toBe('false');

  for (let press = 0; press < 10; press += 1) fireEvent.click(button);

  expect(mounted.editor.workspace.getState().camera.zoom).toBe(limit);
  expect(button.getAttribute('aria-disabled')).toBe('true');
});
