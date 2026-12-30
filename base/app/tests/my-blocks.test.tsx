// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';
import { readMyBlocks } from '../src/editor/my-blocks';

afterEach(cleanup);

// start → [a1, a2].
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

function paletteTree(): HTMLElement {
  return screen.getByRole('tree', { name: 'Palettes' });
}

// Right-click "step 1", choose Save to My Blocks, and save it under this name.
function saveStepAs(name: string): void {
  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Save to My Blocks' }));
  const form = screen.getByRole('dialog', { name: 'Save to My Blocks' });
  fireEvent.change(within(form).getByLabelText('Name'), { target: { value: name } });
  fireEvent.click(within(form).getByRole('button', { name: 'Save' }));
}

function openMyBlocks(): void {
  fireEvent.click(within(paletteTree()).getByRole('treeitem', { name: 'My Blocks' }));
}

function savedNames(mounted: MountedEditor): string[] {
  return readMyBlocks(mounted.userSettings.read()).map((myBlock) => myBlock.name);
}

test('"Save to My Blocks" asks for a name and keeps a copy in the browser, never in the project', async () => {
  const mounted = await mountEditor(project);
  const before = mounted.source.read();

  saveStepAs('Walk and talk');

  expect(savedNames(mounted)).toEqual(['Walk and talk']);
  expect(mounted.source.read()).toBe(before);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test("the name starts as the block's label, an empty one can't be saved, and Cancel saves nothing", async () => {
  const mounted = await mountEditor(project);
  fireEvent.contextMenu(findBlock('step 1'), { clientX: 20, clientY: 20 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Save to My Blocks' }));
  const form = screen.getByRole('dialog', { name: 'Save to My Blocks' });

  expect(within(form).getByLabelText('Name')).toHaveProperty('value', 'step');
  fireEvent.change(within(form).getByLabelText('Name'), { target: { value: ' ' } });
  expect(within(form).getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
  fireEvent.click(within(form).getByRole('button', { name: 'Cancel' }));

  expect(savedNames(mounted)).toEqual([]);
});

test('a tap on a My Block adds plain copies with new ids, as one edit step that one undo takes back', async () => {
  const mounted = await mountEditor(project);
  saveStepAs('Walk and talk');
  openMyBlocks();

  fireEvent.click(within(paletteTree()).getByRole('treeitem', { name: 'Walk and talk' }));

  const after = mounted.source.read();
  expect(after.stacks).toHaveLength(2);
  const added = Object.keys(after.blocks).filter((id) => !(id in project.blocks));
  expect(added.map((id) => after.blocks[id]?.name).toSorted()).toEqual(['toy.say', 'toy.step']);
  mounted.source.undo();
  expect(mounted.source.read().stacks).toHaveLength(1);
});

test('Enter on a My Block adds it too, and Delete takes it out of My Blocks', async () => {
  const mounted = await mountEditor(project);
  saveStepAs('Walk and talk');
  openMyBlocks();
  const row = within(paletteTree()).getByRole('treeitem', { name: 'Walk and talk' });

  fireEvent.keyDown(row, { key: 'Enter' });
  fireEvent.keyDown(row, { key: 'Delete' });

  expect(mounted.source.read().stacks).toHaveLength(2);
  expect(savedNames(mounted)).toEqual([]);
});

test("a My Block that needs a plugin that is off shows greyed out with that plugin's name, and adds nothing", async () => {
  const mounted = await mountEditor(project);
  saveStepAs('Walk and talk');
  const saved = readMyBlocks(mounted.userSettings.read())[0]?.text ?? '';
  // A stack saved where a "ghost" plugin was on, opened here where it isn't.
  const ghostText = saved.replace('"toy.say"', '"ghost.say"');
  await mounted.userSettings.change('app.myBlocks', [{ name: 'Ghost', text: ghostText }]);
  openMyBlocks();

  const row = within(paletteTree()).getByRole('treeitem', { name: /^Ghost/ });
  fireEvent.click(row);

  expect(row.getAttribute('aria-disabled')).toBe('true');
  expect(row.textContent).toContain('needs the ghost plugin');
  expect(mounted.source.read().stacks).toHaveLength(1);
});
