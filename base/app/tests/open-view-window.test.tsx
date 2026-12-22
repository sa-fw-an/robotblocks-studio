// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.getElementById('rbs-stage')?.remove();
});

const project = makeToyProject({ a1: { name: 'toy.step', slots: { far: 1 } } }, [
  { top: 'a1', x: 40, y: 40 },
]);

async function mountPannedAway() {
  const mounted = await mountEditor(project);
  mounted.editor.workspace.setState({ camera: { x: -900, y: -900, zoom: 2 } });
  return mounted;
}

// On a phone the stage fills its own tab, as big as the workspace, without covering it.
function addStageTab(): void {
  const stage = document.createElement('section');
  stage.id = 'rbs-stage';
  stage.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
  document.body.append(stage);
}

async function nextFrame(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
}

function replaceEveryBlock(program: Awaited<ReturnType<typeof mountPannedAway>>['program']): void {
  program.apply({
    label: 'toy.lesson',
    source: 'tool',
    changes: [
      { kind: 'removeStack', index: 0, stack: { top: 'a1', x: 40, y: 40 } },
      { kind: 'removeBlock', id: 'a1', block: { name: 'toy.step', slots: { far: 1 } } },
      { kind: 'addBlock', id: 'b1', block: { name: 'toy.step', slots: { far: 2 } } },
      { kind: 'addStack', index: 0, stack: { top: 'b1', x: 40, y: 40 } },
    ],
    focus: ['b1'],
  });
}

test('blocks a tool puts in place of every other block show from their first stack', async () => {
  const { editor, program } = await mountPannedAway();

  replaceEveryBlock(program);
  await nextFrame();

  expect(editor.workspace.getState().camera).toEqual({ x: 0, y: 0, zoom: 1 });
});

test('on a phone, where the stage has a tab of its own, the blocks still open at the top', async () => {
  addStageTab();
  const { editor, program } = await mountPannedAway();

  replaceEveryBlock(program);
  await nextFrame();

  expect(editor.workspace.getState().camera).toEqual({ x: 0, y: 0, zoom: 1 });
});

test('an edit by hand leaves the view where it is', async () => {
  const { editor, program } = await mountPannedAway();

  program.apply({
    label: 'toy.add',
    source: 'user',
    changes: [
      { kind: 'addBlock', id: 'b1', block: { name: 'toy.step', slots: { far: 2 } } },
      { kind: 'addStack', index: 1, stack: { top: 'b1', x: 400, y: 40 } },
    ],
    focus: ['b1'],
  });
  await nextFrame();

  expect(editor.workspace.getState().camera).toEqual({ x: -900, y: -900, zoom: 2 });
});
