// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { listPalettes } from '../src/index';
import type { BlockEditor } from '../src/index';
import { BlockHelpList } from '../src/editor/block-help-list';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';
import { makeToyProject } from './editor-test-base';

afterEach(cleanup);

// The name holds the words the example shows too, so it starts like this and goes on with them.
const EXAMPLE_NAME = /^Add the example for repeat: repeat/;

async function showBlockHelp(isShown: (fullName: string) => boolean = () => true) {
  const mounted = await mountEditor(makeToyProject({}, []));
  const madeWay: string[] = [];
  const shownEditor: BlockEditor = {
    ...mounted.editor,
    palettes: listPalettes(mounted.kernel, mounted.editor.findText, isShown),
  };
  render(<BlockHelpList editor={shownEditor} showBlocks={() => madeWay.push('blocks')} />);
  return { mounted, madeWay };
}

// The names of the blocks in each stack, top first, with the blocks in each mouth after their holder.
function stackNames({ source }: MountedEditor): string[][] {
  const project = source.read();
  function chain(id: string | undefined): string[] {
    const block = id === undefined ? undefined : project.blocks[id];
    if (block === undefined) return [];
    const inside = Object.values(block.inside ?? {}).flatMap(chain);
    return [block.name, ...inside, ...chain(block.next)];
  }
  return project.stacks.map((stack) => chain(stack.top));
}

test('a block with an example shows it in Block help, drawn as its stack', async () => {
  await showBlockHelp();

  const example = screen.getByRole('button', { name: EXAMPLE_NAME });
  expect(example.querySelectorAll('.rbs-outline').length).toBe(3);
  expect(screen.getAllByRole('button', { name: /^Add the example/ })).toHaveLength(1);
});

test('dragging an example out drops its whole stack as one undo step, and Block help makes way', async () => {
  const { mounted, madeWay } = await showBlockHelp();
  const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 };

  const example = screen.getByRole('button', { name: EXAMPLE_NAME });
  fireEvent.pointerDown(example, { ...pointer, clientX: 0, clientY: 0 });
  fireEvent.pointerMove(window, { ...pointer, clientX: 200, clientY: 100 });
  fireEvent.pointerUp(window, { ...pointer, clientX: 200, clientY: 100 });

  expect(stackNames(mounted)).toEqual([['toy.repeat', 'toy.step', 'toy.say']]);
  expect(madeWay).toEqual(['blocks']);
  mounted.source.undo();
  expect(mounted.source.read().stacks).toEqual([]);
  expect(mounted.source.canUndo()).toBe(false);
});

test('a tap on an example adds its stack with the example’s values, and Block help makes way', async () => {
  const { mounted, madeWay } = await showBlockHelp();

  fireEvent.click(screen.getByRole('button', { name: EXAMPLE_NAME }));

  const project = mounted.source.read();
  const top = project.blocks[project.stacks[0]?.top ?? ''];
  expect(top?.slots?.times).toBe(3);
  expect(stackNames(mounted)).toEqual([['toy.repeat', 'toy.step', 'toy.say']]);
  expect(madeWay).toEqual(['blocks']);
});

test('an example that uses a block the preset hides is not shown', async () => {
  await showBlockHelp((fullName) => fullName !== 'toy.say');

  expect(screen.getByText('Repeats.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: EXAMPLE_NAME })).toBeNull();
});

test('a block’s help bubble shows its example, and a tap adds it and closes the bubble', async () => {
  const mounted = await mountEditor(
    makeToyProject({ r1: { name: 'toy.repeat', slots: { times: 4 } } }, [
      { top: 'r1', x: 0, y: 0 },
    ]),
  );
  fireEvent.contextMenu(findBlock('repeat 4'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Help' }));

  fireEvent.click(screen.getByRole('button', { name: EXAMPLE_NAME }));

  expect(stackNames(mounted)).toEqual([['toy.repeat'], ['toy.repeat', 'toy.step', 'toy.say']]);
  expect(screen.queryByRole('dialog', { name: 'Help' })).toBeNull();
});
