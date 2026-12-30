// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { addStageWindow, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.getElementById('rbs-stage')?.remove();
  vi.unstubAllGlobals();
});

// A start block in view, a step far to the right and a say far below. The workspace is 800 by 600.
const project = makeToyProject(
  {
    go: { name: 'toy.start' },
    a1: { name: 'toy.step', slots: { far: 1 } },
    b1: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [
    { top: 'go', x: 100, y: 100 },
    { top: 'a1', x: 3000, y: 200 },
    { top: 'b1', x: 200, y: 4000 },
  ],
);

// The marks are measured each time they draw, so a small pan shows them in the test's 800 by 600 workspace.
function panALittle(mounted: MountedEditor): void {
  act(() => {
    mounted.editor.workspace.setState({ camera: { x: -1, y: -1, zoom: 1 } });
  });
}

function mark(name: string): HTMLElement {
  return screen.getByRole('button', { name: `Show the stack ${name}` });
}

test('each stack outside the view gets a mark at the edge it is beyond, and a stack in view gets none', async () => {
  panALittle(await mountEditor(project));

  expect(mark('step 1').dataset.side).toBe('end');
  expect(mark('say hi').dataset.side).toBe('down');
  expect(screen.queryByRole('button', { name: 'Show the stack start' })).toBeNull();
});

test('a mark sits along its edge across from the stack', async () => {
  panALittle(await mountEditor(project));

  expect(mark('step 1').style.top).not.toBe('');
  expect(mark('say hi').style.insetInlineStart).not.toBe('');
});

test('pressing a mark brings its stack into view, and its mark goes', async () => {
  const mounted = await mountEditor(project);
  panALittle(mounted);

  fireEvent.click(mark('step 1'));

  expect(mounted.editor.workspace.getState().camera.x).toBeLessThan(-2000);
  expect(screen.queryByRole('button', { name: 'Show the stack step 1' })).toBeNull();
});

test('the marks stay out of the Tab order but keep their names, since Ctrl+arrow keys go between stacks', async () => {
  panALittle(await mountEditor(project));

  expect(mark('step 1').tabIndex).toBe(-1);
  expect(mark('say hi').tabIndex).toBe(-1);
});

test('stacks beyond the same edge, side by side, share one mark, which shows the nearest first', async () => {
  const neighbours = makeToyProject(
    {
      near: { name: 'toy.say', slots: { words: 'near' } },
      far: { name: 'toy.say', slots: { words: 'far' } },
    },
    [
      { top: 'far', x: 210, y: 4000 },
      { top: 'near', x: 200, y: 900 },
    ],
  );
  panALittle(await mountEditor(neighbours));

  expect(mark('say near')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Show the stack say far' })).toBeNull();
});

test('the marks are placed again when only the workspace changes size, as when the side panel opens', async () => {
  const tellResized: (() => void)[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(tell: () => void) {
        tellResized.push(tell);
      }
      observe(): void {}
      disconnect(): void {}
    },
  );
  const mounted = await mountEditor(project);
  panALittle(mounted);
  expect(screen.queryByRole('button', { name: 'Show the stack start' })).toBeNull();

  const { workspace } = mounted.editor.elements;
  if (workspace !== null) workspace.getBoundingClientRect = () => new DOMRect(0, 0, 90, 600);
  act(() => {
    for (const tell of tellResized) tell();
  });

  expect(mark('start').dataset.side).toBe('end');
});

test('a mark along the bottom clears the workspace buttons, even with little room beside them', async () => {
  const mounted = await mountEditor(project);
  const buttons = document.querySelector<HTMLElement>('.rbs-workspace-buttons');
  if (buttons === null) throw new Error('The workspace has no buttons');
  buttons.getBoundingClientRect = () => new DOMRect(70, 550, 300, 44);

  panALittle(mounted);

  expect(Number.parseFloat(mark('say hi').style.insetInlineStart) + 44).toBeLessThanOrEqual(70);
});

test('a stack wholly behind the stage gets a mark too', async () => {
  addStageWindow({ x: 60, y: 60, width: 500, height: 400 });

  panALittle(await mountEditor(project));

  expect(mark('start')).toBeTruthy();
});

test('a mark at the edge the stage sits on moves along to where the stage ends', async () => {
  addStageWindow({ x: 400, y: 16, width: 384, height: 300 });

  panALittle(await mountEditor(project));

  expect(mark('step 1').style.top).toBe('316px');
});

test('with a stage across the whole top, the marks at the top sit under it', async () => {
  const above = makeToyProject({ go: { name: 'toy.start' } }, [{ top: 'go', x: 100, y: -900 }]);
  addStageWindow({ x: 0, y: 0, width: 800, height: 250 });

  panALittle(await mountEditor(above));

  expect(mark('start').style.top).toBe('250px');
});

test('a mark clears the stage again when the stage moves', async () => {
  const stage = addStageWindow({ x: 400, y: 260, width: 384, height: 300 });
  stage.getAnimations = () => [];
  panALittle(await mountEditor(project));

  stage.getBoundingClientRect = () => new DOMRect(400, 16, 384, 300);
  stage.style.top = '16px';

  await vi.waitFor(() => {
    expect(mark('step 1').style.top).toBe('316px');
  });
});
