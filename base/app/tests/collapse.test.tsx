// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { HiddenProblemNotice } from '../src/editor/hidden-problem';
import { makeToyProject } from './editor-test-base';
import { descriptionOf, findBlock, mountEditor, settle } from './editor-mount';

afterEach(cleanup);

// start → [repeat 4 { step 1, say hi }, step 3]; a loose repeat 2 { step 5 } to the right.
function makeProject(collapsed: string[] = []): Project {
  const project = makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'r1' } },
      r1: { name: 'toy.repeat', slots: { times: 4 }, inside: { do: 'a1' }, next: 'a3' },
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
      a2: { name: 'toy.say', slots: { words: 'hi' } },
      a3: { name: 'toy.step', slots: { far: 3 } },
      b1: { name: 'toy.repeat', slots: { times: 2 }, inside: { do: 'c1' } },
      c1: { name: 'toy.step', slots: { far: 5 } },
    },
    [
      { top: 'go', x: 0, y: 0 },
      { top: 'b1', x: 400, y: 0 },
    ],
  );
  for (const id of collapsed) {
    const block = project.blocks[id];
    if (block !== undefined) block.collapsed = true;
  }
  return project;
}

function drawnNames(): string[] {
  const tree = screen.getByRole('tree', { name: /^Blocks/ });
  return within(tree)
    .getAllByRole('treeitem')
    .map((item) => item.getAttribute('aria-label')?.split(',')[0] ?? '');
}

function openBlockMenu(name: string): HTMLElement {
  fireEvent.contextMenu(findBlock(name), { clientX: 20, clientY: 20 });
  return screen.getByRole('menu', { name: 'Block menu' });
}

function openWorkspaceMenu(): HTMLElement {
  fireEvent.contextMenu(screen.getByRole('tree', { name: /^Blocks/ }), {
    clientX: 700,
    clientY: 500,
  });
  return screen.getByRole('menu', { name: 'Workspace menu' });
}

function menuItemNames(menu: HTMLElement): string[] {
  return within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent);
}

test('a collapsed block shows only its top row, and the blocks below it still show', async () => {
  await mountEditor(makeProject(['r1']));

  expect(drawnNames()).toEqual(['start', 'repeat 4', 'step 3', 'repeat 2', 'step 5']);
  expect(findBlock('repeat 4').getAttribute('aria-expanded')).toBe('false');
});

test('a collapsed block is one row tall, with a badge saying how many blocks it hides', async () => {
  const mounted = await mountEditor(makeProject(['r1']));

  const box = mounted.editor
    .layoutsFor(mounted.source.read())[0]
    ?.boxes.find((candidate) => candidate.id === 'r1');

  expect(box?.height).toBe(32);
  expect(box?.hidden?.words).toBe('…2');
});

test("a collapsed block's spoken name says it is collapsed and how many blocks it hides", async () => {
  await mountEditor(makeProject(['r1']));

  expect(findBlock('repeat 4').getAttribute('aria-label')).toContain('collapsed, 2 blocks hidden');
});

test('Collapse in the block menu folds the block as one edit step, and undo unfolds it', async () => {
  const mounted = await mountEditor(makeProject());

  fireEvent.click(within(openBlockMenu('repeat 4')).getByRole('menuitem', { name: 'Collapse' }));
  await settle();
  expect(mounted.source.read().blocks.r1?.collapsed).toBe(true);
  expect(drawnNames()).not.toContain('step 1');

  mounted.source.undo();
  expect(mounted.source.read().blocks.r1?.collapsed).toBeUndefined();
  expect(mounted.source.canUndo()).toBe(false);
});

test('Expand in the block menu unfolds a collapsed block', async () => {
  const mounted = await mountEditor(makeProject(['r1']));

  fireEvent.click(within(openBlockMenu('repeat 4')).getByRole('menuitem', { name: 'Expand' }));
  await settle();

  expect(mounted.source.read().blocks.r1?.collapsed).toBeUndefined();
  expect(drawnNames()).toContain('step 1');
});

test('a block with no mouth has no Collapse or Expand in its menu', async () => {
  await mountEditor(makeProject());

  const items = menuItemNames(openBlockMenu('step 3'));

  expect(items).not.toContain('Collapse');
  expect(items).not.toContain('Expand');
});

test('an empty block with a mouth has no Collapse, since it would hide nothing', async () => {
  await mountEditor(
    makeToyProject({ e1: { name: 'toy.repeat', slots: { times: 2 } } }, [
      { top: 'e1', x: 0, y: 0 },
    ]),
  );

  expect(menuItemNames(openBlockMenu('repeat 2'))).not.toContain('Collapse');
});

test('tapping the hidden-blocks badge expands the block', async () => {
  const mounted = await mountEditor(makeProject(['r1']));

  fireEvent.click(within(findBlock('repeat 4')).getByRole('button', { name: 'Expand …2' }));

  expect(mounted.source.read().blocks.r1?.collapsed).toBeUndefined();
  expect(mounted.ranStacks).toEqual([]);
});

test('Collapse all folds every stack top as one edit step; Expand all opens every block', async () => {
  const mounted = await mountEditor(makeProject(['r1']));

  fireEvent.click(within(openWorkspaceMenu()).getByRole('menuitem', { name: 'Collapse all' }));
  await settle();
  expect(drawnNames()).toEqual(['start', 'repeat 2']);

  fireEvent.click(within(openWorkspaceMenu()).getByRole('menuitem', { name: 'Expand all' }));
  const blocks = mounted.source.read().blocks;
  expect(Object.values(blocks).some((block) => block.collapsed === true)).toBe(false);
  mounted.source.undo();
  mounted.source.undo();
  expect(mounted.source.read()).toEqual(makeProject(['r1']));
});

test('the workspace menu hides Expand all when nothing is collapsed', async () => {
  await mountEditor(makeProject());

  expect(menuItemNames(openWorkspaceMenu())).not.toContain('Expand all');
});

test('C collapses and expands the focused block, and a screen reader hears it', async () => {
  const mounted = await mountEditor(makeProject());
  const user = userEvent.setup();

  findBlock('repeat 4').focus();
  await user.keyboard('c');
  await settle();
  expect(mounted.source.read().blocks.r1?.collapsed).toBe(true);
  expect(mounted.announcer.read().polite).toBe('Collapsed repeat 4');

  findBlock('repeat 4').focus();
  await user.keyboard('c');
  await settle();
  expect(mounted.source.read().blocks.r1?.collapsed).toBeUndefined();
  expect(mounted.announcer.read().polite).toBe('Expanded repeat 4');
});

test("C on a block with no mouth changes nothing and says it can't be collapsed", async () => {
  const mounted = await mountEditor(makeProject());
  const user = userEvent.setup();

  findBlock('step 3').focus();
  await user.keyboard('c');
  await settle();

  expect(mounted.source.canUndo()).toBe(false);
  expect(mounted.announcer.read().polite).toBe("step 3 can't be collapsed");
});

test('the arrow keys skip the blocks a collapsed block hides', async () => {
  await mountEditor(makeProject(['r1']));
  const user = userEvent.setup();

  findBlock('repeat 4').focus();
  await user.keyboard('{ArrowDown}');

  expect(document.activeElement).toBe(findBlock('step 3'));
});

test('dragging a collapsed block moves everything it hides with it', async () => {
  const mounted = await mountEditor(makeProject(['b1']));
  const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 };

  fireEvent.pointerDown(findBlock('repeat 2'), { ...pointer, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 100, clientY: 300 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 100, clientY: 300 });

  const project = mounted.source.read();
  expect(project.stacks[1]).toEqual({ top: 'b1', x: 100, y: 300 });
  expect(project.blocks.b1?.inside?.do).toBe('c1');
});

test('a failure inside a collapsed block shows a red badge on it, which a screen reader hears', async () => {
  const mounted = await mountEditor(makeProject(['r1']));

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a2', code: 'pluginBug', params: {} });
  });

  expect(findBlock('repeat 4').querySelector('.rbs-hidden-failure')).not.toBeNull();
  expect(descriptionOf(findBlock('repeat 4'))).toBe(
    'Problem in say: Something went wrong inside this block.',
  );
});

test('a collapsed block whose id is constructor shows the red badge only once a block inside fails', async () => {
  const mounted = await mountEditor(
    makeToyProject(
      {
        constructor: {
          name: 'toy.repeat',
          slots: { times: 2 },
          inside: { do: 'a1' },
          collapsed: true,
        },
        a1: { name: 'toy.say', slots: { words: 'hi' } },
      },
      [{ top: 'constructor', x: 0, y: 0 }],
    ),
  );
  const badge = () => findBlock('repeat 2').querySelector('.rbs-hidden-failure');
  expect(badge()).toBeNull();

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'pluginBug', params: {} });
  });

  expect(badge()).not.toBeNull();
});

test('"Show me" expands every block hiding the failure, as one edit step, and focuses it', async () => {
  const mounted = await mountEditor(makeProject(['go', 'r1']));
  render(<HiddenProblemNotice editor={mounted.editor} showBlocks={() => undefined} />);
  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a2', code: 'pluginBug', params: {} });
  });

  expect(screen.getByText(/Problem in say/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
  await settle();

  expect(mounted.source.read().blocks.go?.collapsed).toBeUndefined();
  expect(mounted.source.read().blocks.r1?.collapsed).toBeUndefined();
  expect(mounted.editor.view.getState().focus).toEqual({ block: 'a2' });
  expect(findBlock('say hi').className).toContain('is-failed');
  mounted.source.undo();
  expect(mounted.source.read()).toEqual(makeProject(['go', 'r1']));
});

test('the badge count follows a change to the blocks a collapsed block hides', async () => {
  const mounted = await mountEditor(makeProject(['r1']));
  mounted.editor.layoutsFor(mounted.source.read());

  mounted.source.apply({
    label: 'editor.steps.add',
    source: 'run',
    changes: [
      { kind: 'addBlock', id: 'a9', block: { name: 'toy.step', slots: { far: 9 } } },
      { kind: 'setLink', parent: 'a2', place: { kind: 'next' }, after: 'a9' },
    ],
    focus: [],
  });

  const box = mounted.editor
    .layoutsFor(mounted.source.read())[0]
    ?.boxes.find((candidate) => candidate.id === 'r1');
  expect(box?.hidden?.words).toBe('…3');
});

test('collapsing a block lets go of a selected block inside it, so Delete changes nothing unseen', async () => {
  const mounted = await mountEditor(makeProject());
  act(() => {
    mounted.editor.view.setState({ selection: ['a1', 'b1'] });
  });

  fireEvent.click(within(openBlockMenu('start')).getByRole('menuitem', { name: 'Collapse' }));
  await settle();

  expect(mounted.editor.view.getState().selection).toEqual(['b1']);
});
