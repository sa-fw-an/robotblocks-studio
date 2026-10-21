// @vitest-environment happy-dom
import { act, cleanup, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { deleteBlocks } from '../src/editor/block-actions';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

const PSEUDO_WORDS = { toy: { errors: { tooFar: 'Too far, friend.' } } };

test('an error on a block is shown in the new language after the language changes', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });

  mounted.changeWords(PSEUDO_WORDS);

  expect(within(findBlock('step 1')).getByRole('alert').textContent).toBe('Too far, friend.');
});

test('the trash, zoom and run feedback stay when the language changes', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    deleteBlocks(mounted.editor, 'a2', true);
    mounted.editor.workspace.setState({ camera: { x: 10, y: 20, zoom: 2 } });
  });
  const before = mounted.editor;

  mounted.changeWords(PSEUDO_WORDS);

  expect(mounted.editor).not.toBe(before);
  expect(mounted.editor.trash.getState().items).toHaveLength(1);
  expect(mounted.editor.workspace.getState().camera).toEqual({ x: 10, y: 20, zoom: 2 });
  expect(mounted.editor.feedback).toBe(before.feedback);
});
