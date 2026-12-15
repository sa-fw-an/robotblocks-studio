// @vitest-environment happy-dom
import { act, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { autoScrollStep, scrollWhileDragging } from '../src/editor/auto-scroll';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

// The workspace in the mounted editor is 800 × 600 px at the page's top-left corner.
const WORKSPACE = { left: 0, top: 0, right: 800, bottom: 600 };
const FINGER = { pointerId: 4, pointerType: 'touch', button: 0, isPrimary: true };

test('in the middle of the workspace the view does not pan', () => {
  expect(autoScrollStep(WORKSPACE, { x: 400, y: 300 })).toEqual({ x: 0, y: 0 });
});

test('near the left edge the view pans to show what is left, faster closer to the edge', () => {
  const near = autoScrollStep(WORKSPACE, { x: 30, y: 300 });
  const nearer = autoScrollStep(WORKSPACE, { x: 5, y: 300 });

  expect(near.x).toBeGreaterThan(0);
  expect(nearer.x).toBeGreaterThan(near.x);
  expect(near.y).toBe(0);
});

test('near the bottom edge the view pans to show what is below', () => {
  expect(autoScrollStep(WORKSPACE, { x: 400, y: 590 }).y).toBeLessThan(0);
});

test('outside the workspace, as over the palette, the view does not pan', () => {
  expect(autoScrollStep(WORKSPACE, { x: -10, y: 300 })).toEqual({ x: 0, y: 0 });
});

test('a block dragged near the right edge pans the view each frame, and stops when the drag ends', async () => {
  const mounted = await mountEditor(
    makeToyProject({ b1: { name: 'toy.repeat', slots: { times: 4 } } }, [
      { top: 'b1', x: 100, y: 100 },
    ]),
  );
  const camera = () => mounted.editor.workspace.getState().camera;
  const state = { moving: undefined, isArmed: false };
  fireEvent.pointerDown(findBlock('repeat 4'), { ...FINGER, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(window, { ...FINGER, clientX: 300, clientY: 300 });
  scrollWhileDragging(mounted.editor, state);
  fireEvent.pointerMove(window, { ...FINGER, clientX: 795, clientY: 300 });
  const before = camera().x;

  scrollWhileDragging(mounted.editor, state);
  const panned = camera().x;
  fireEvent.pointerUp(window, { ...FINGER, clientX: 795, clientY: 300 });
  scrollWhileDragging(mounted.editor, state);

  expect(panned).toBeLessThan(before);
  expect(camera().x).toBe(panned);
});

test('a drag that comes in across an edge, as from the palette, does not pan until it has been inside', async () => {
  const mounted = await mountEditor(
    makeToyProject({ b1: { name: 'toy.repeat', slots: { times: 4 } } }, [
      { top: 'b1', x: 100, y: 100 },
    ]),
  );
  const camera = () => mounted.editor.workspace.getState().camera;
  const state = { moving: undefined, isArmed: false };
  fireEvent.pointerDown(findBlock('repeat 4'), { ...FINGER, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(window, { ...FINGER, clientX: 795, clientY: 300 });
  const before = camera().x;

  scrollWhileDragging(mounted.editor, state);

  expect(camera().x).toBe(before);
});

// Waits for the browser to draw a few screen frames.
async function waitFrames(count: number): Promise<void> {
  for (let drawn = 0; drawn < count; drawn += 1) {
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }
}

test('with no drag on, the auto-scroll does no work on each screen frame', async () => {
  const mounted = await mountEditor(
    makeToyProject({ b1: { name: 'toy.repeat', slots: { times: 4 } } }, [
      { top: 'b1', x: 100, y: 100 },
    ]),
  );
  // Each frame of the auto-scroll starts by reading the drag.
  const readsDrag = vi.spyOn(mounted.editor.workspace, 'getState');

  await waitFrames(3);

  expect(readsDrag).not.toHaveBeenCalled();
});
