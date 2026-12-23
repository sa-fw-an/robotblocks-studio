// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { EditStep } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import { hideOrShowBlocks } from '../src/index';
import { deleteBlocks } from '../src/editor/block-actions';
import { showBlock } from '../src/editor/show-block';
import { HiddenProblemNotice } from '../src/editor/hidden-problem';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

const project = makeToyProject({ a: { name: 'toy.say', slots: { words: 'hi' } } }, [
  { top: 'a', x: 0, y: 0 },
]);

function isHiding(mounted: MountedEditor): boolean {
  return mounted.editor.workspace.getState().isHidingBlocks;
}

async function mountHidden(): Promise<MountedEditor> {
  const mounted = await mountEditor(project);
  fireEvent.click(screen.getByRole('button', { name: 'Hide blocks' }));
  return mounted;
}

function sayBye(source: EditStep['source']): EditStep {
  return {
    label: 'editor.steps.setSlot',
    source,
    changes: [{ kind: 'setSlot', id: 'a', slot: 'words', before: 'hi', after: 'bye' }],
    focus: ['a'],
  };
}

// The project tells the workspace about a change a moment after it happens.
async function applyStep(mounted: MountedEditor, step: EditStep): Promise<void> {
  await act(async () => {
    mounted.source.apply(step);
    await Promise.resolve();
  });
}

test('Hide blocks leaves only Show blocks, and a press on it brings everything back', async () => {
  const mounted = await mountHidden();

  expect(isHiding(mounted)).toBe(true);
  expect(screen.queryByRole('button', { name: 'Trash' })).toBeNull();
  expect(mounted.source.read()).toEqual(project);

  fireEvent.click(screen.getByRole('button', { name: 'Show blocks' }));

  expect(isHiding(mounted)).toBe(false);
  expect(screen.getByRole('button', { name: 'Trash' })).toBeDefined();
});

test('hiding drops the selection and closes the menu, so no key changes a block nobody sees', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    mounted.editor.view.setState({ selection: ['a'] });
    mounted.editor.workspace.setState({ menu: { kind: 'block', block: 'a', at: { x: 0, y: 0 } } });
  });

  act(() => {
    hideOrShowBlocks(mounted.editor);
  });

  expect(mounted.editor.view.getState().selection).toEqual([]);
  expect(screen.queryByRole('menu')).toBeNull();
});

test('an edit someone makes shows the blocks again, but one a running program makes does not', async () => {
  const mounted = await mountHidden();

  await applyStep(mounted, sayBye('run'));
  expect(isHiding(mounted)).toBe(true);

  await act(async () => {
    mounted.source.undo();
    await Promise.resolve();
  });
  expect(isHiding(mounted)).toBe(false);
});

test('placing a block with the keyboard shows the blocks, so its spots can be seen', async () => {
  const mounted = await mountHidden();
  const row = screen.getByText('stop').closest('li');
  if (row === null) throw new Error('The palette has no stop row');

  fireEvent.keyDown(row, { key: 'Enter' });

  expect(isHiding(mounted)).toBe(false);
});

test('a tool that shows a block brings the blocks back', async () => {
  const mounted = await mountHidden();

  act(() => {
    showBlock(mounted.editor, 'a');
  });

  expect(isHiding(mounted)).toBe(false);
});

test('a block that fails while hidden shows in the status bar, and Show me brings it back', async () => {
  const mounted = await mountHidden();
  render(<HiddenProblemNotice editor={mounted.editor} showBlocks={() => undefined} />);
  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a', code: 'pluginBug', params: {} });
  });

  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));

  expect(isHiding(mounted)).toBe(false);
});

test('deleting a failed block, or opening another project, takes its problem away', async () => {
  const mounted = await mountHidden();
  const failBlock = () => {
    mounted.run.send('run.blockFailed', { block: 'a', code: 'pluginBug', params: {} });
  };
  act(failBlock);

  await act(async () => {
    deleteBlocks(mounted.editor, 'a', true);
    await Promise.resolve();
  });
  expect(mounted.editor.feedback.store.getState().failures).toEqual({});

  act(failBlock);
  await act(async () => {
    mounted.program.open(mounted.program.save());
    await Promise.resolve();
  });
  expect(mounted.editor.feedback.store.getState().failures).toEqual({});
});
