// @vitest-environment happy-dom
import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { changeBlockSize } from '../src/editor/workspace-view';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

const oneRepeat = makeToyProject({ re: { name: 'toy.repeat', slots: { times: 3 } } }, [
  { top: 're', x: 0, y: 0 },
]);

function paletteBlockWidth(name: string): number {
  const palette = screen.getByRole('navigation', { name: 'Palettes' });
  const button = within(palette).getByRole('button', { name });
  return parseFloat(button.style.width);
}

// The world layer's CSS scale: how big a workspace block shows on screen.
function workspaceScale(): number {
  const world = findBlock('repeat 3').closest<HTMLElement>('.rbs-world');
  const scale = /scale\(([\d.]+)\)/.exec(world?.style.transform ?? '');
  return Number(scale?.[1]);
}

test('a large block size draws palette blocks bigger', async () => {
  const { editor } = await mountEditor(oneRepeat);
  const normalWidth = paletteBlockWidth('repeat 4');

  act(() => {
    changeBlockSize(editor.workspace, 'large');
  });

  expect(paletteBlockWidth('repeat 4')).toBeGreaterThan(normalWidth);
});

test('a large block size draws workspace blocks bigger at the same zoom', async () => {
  const { editor } = await mountEditor(oneRepeat);
  const normalScale = workspaceScale();

  act(() => {
    changeBlockSize(editor.workspace, 'large');
  });

  expect(workspaceScale()).toBeGreaterThan(normalScale);
});

test('going back to the normal block size goes back to the normal zoom', async () => {
  const { editor } = await mountEditor(oneRepeat);

  act(() => {
    changeBlockSize(editor.workspace, 'extra-large');
    changeBlockSize(editor.workspace, 'normal');
  });

  expect(workspaceScale()).toBe(1);
});
