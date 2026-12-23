// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { deleteBlocks } from '../src/editor/block-actions';
import { makeToyProject } from './editor-test-base';
import { descriptionOf, findBlock, mountEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.getElementById('rbs-stage')?.remove();
});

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

  expect(descriptionOf(findBlock('step 1'))).toBe('Too far, friend.');
});

// The stage window over the blocks, as on a desktop.
function addStageWindow(): void {
  const stage = document.createElement('section');
  stage.id = 'rbs-stage';
  stage.dataset.coversBlocks = '';
  stage.getBoundingClientRect = () => new DOMRect(500, 0, 300, 200);
  document.body.append(stage);
}

async function nextFrame(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
}

test('with the stage over the blocks, the view stays where it was when the language changes', async () => {
  addStageWindow();
  const mounted = await mountEditor(project);
  await nextFrame();
  act(() => {
    mounted.editor.workspace.setState({ camera: { x: 10, y: 20, zoom: 2 } });
  });

  mounted.changeWords(PSEUDO_WORDS);
  await nextFrame();

  expect(mounted.editor.workspace.getState().camera).toEqual({ x: 10, y: 20, zoom: 2 });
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
