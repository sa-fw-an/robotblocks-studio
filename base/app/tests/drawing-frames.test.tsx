// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { showDueVisuals, useVisualFrames } from '../src/index';

// The screen frames asked for and not shown yet.
let waitingFrames: (() => void)[] = [];

beforeEach(() => {
  waitingFrames = [];
  vi.stubGlobal('requestAnimationFrame', (showFrame: () => void) => waitingFrames.push(showFrame));
  vi.stubGlobal('cancelAnimationFrame', () => {
    waitingFrames = [];
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function showNextFrame(): void {
  for (const showFrame of waitingFrames.splice(0)) showFrame();
}

// An engine with `coming` drawings booked, one of them due on each frame.
function makeFakeEngine() {
  const listeners = new Set<() => void>();
  const drawings = { coming: 0, shown: 0 };
  return {
    drawings,
    book(count: number) {
      drawings.coming += count;
      for (const listener of listeners) listener();
    },
    showDueDrawings() {
      if (drawings.coming === 0) return;
      drawings.coming -= 1;
      drawings.shown += 1;
    },
    hasVisualsComing: () => drawings.coming > 0,
    onVisualsComing(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const NO_GLOWS = { showDueHighlights: () => undefined };

test('with nothing to show, the window asks for no more screen frames', () => {
  renderHook(() => {
    useVisualFrames(makeFakeEngine(), NO_GLOWS);
  });
  showNextFrame();

  expect(waitingFrames).toHaveLength(0);
});

test('a booked drawing wakes the frames at once, and they go on until every drawing has shown', () => {
  const engine = makeFakeEngine();
  renderHook(() => {
    useVisualFrames(engine, NO_GLOWS);
  });
  showNextFrame();

  engine.book(1);
  engine.book(1);
  expect(waitingFrames).toHaveLength(1);
  showNextFrame();
  showNextFrame();

  expect(engine.drawings.shown).toBe(2);
  expect(waitingFrames).toHaveLength(0);
});

test('the screen frames stop when the window closes', () => {
  const engine = makeFakeEngine();
  const { unmount } = renderHook(() => {
    useVisualFrames(engine, NO_GLOWS);
  });
  engine.book(5);

  unmount();
  engine.book(1);

  expect(waitingFrames).toHaveLength(0);
});

test('showing due visuals at once shows the drawings and the glows', () => {
  const shownParts: string[] = [];

  showDueVisuals(
    { showDueDrawings: () => shownParts.push('drawings') },
    { showDueHighlights: () => shownParts.push('highlights') },
  );

  expect(shownParts).toEqual(['drawings', 'highlights']);
});
