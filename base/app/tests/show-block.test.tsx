// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { showBlock } from '../src/editor/show-block';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// The workspace is 800 × 600 px. One step on screen, and one far below the bottom edge.
function makeProject(): Project {
  return makeToyProject(
    {
      go: { name: 'toy.start', inside: { do: 'a1' } },
      a1: { name: 'toy.step', slots: { far: 1 } },
      low: { name: 'toy.start', inside: { do: 'a2' } },
      a2: { name: 'toy.step', slots: { far: 2 } },
    },
    [
      { top: 'go', x: 100, y: 100 },
      { top: 'low', x: 100, y: 3000 },
    ],
  );
}

function glowOf(name: string): string | undefined {
  return findBlock(name).querySelector('path')?.style.filter;
}

test('showing a block out of view brings it into view and makes it glow', async () => {
  const mounted = await mountEditor(makeProject());

  act(() => {
    showBlock(mounted.editor, 'a2');
  });

  expect(mounted.editor.workspace.getState().camera.y).toBeLessThan(-2000);
  expect(glowOf('step 2')).toContain('--block-toy-moves-highlight');
});

test('showing a block selects nothing, moves no focus and changes nothing in the project', async () => {
  const mounted = await mountEditor(makeProject());

  act(() => {
    showBlock(mounted.editor, 'a2');
  });

  expect(mounted.editor.view.getState().selection).toEqual([]);
  expect(mounted.editor.view.getState().focus).toBeUndefined();
  expect(mounted.source.read()).toEqual(makeProject());
});

test('a shown block stops glowing after a moment', async () => {
  const mounted = await mountEditor(makeProject());
  vi.useFakeTimers({ toFake: ['setTimeout'] });

  act(() => {
    showBlock(mounted.editor, 'a1');
  });
  act(() => {
    vi.advanceTimersByTime(1000);
  });

  expect(glowOf('step 1')).toBe('');
});
