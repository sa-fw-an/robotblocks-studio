// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { HiddenProblemNotice } from '../src/editor/hidden-problem';
import { makeToyProject } from './editor-test-base';
import { mountEditor, settle } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(cleanup);

// The workspace is 800 × 600 px. A start on screen, and a repeat { say hi } far below the bottom edge.
function makeProject(): Project {
  return makeToyProject(
    {
      go: { name: 'toy.start' },
      r1: { name: 'toy.repeat', slots: { times: 4 }, inside: { do: 'a1' } },
      a1: { name: 'toy.say', slots: { words: 'hi' } },
    },
    [
      { top: 'go', x: 100, y: 100 },
      { top: 'r1', x: 100, y: 3000 },
    ],
  );
}

function collapseRepeat(project: Project): Project {
  const repeat = project.blocks.r1;
  if (repeat !== undefined) repeat.collapsed = true;
  return project;
}

async function mountWithNotice(project: Project): Promise<MountedEditor> {
  const mounted = await mountEditor(project);
  render(<HiddenProblemNotice editor={mounted.editor} showBlocks={() => undefined} />);
  return mounted;
}

function fail(mounted: MountedEditor, block: string): void {
  act(() => {
    mounted.run.send('run.blockFailed', { block, code: 'pluginBug', params: {} });
  });
}

test('a failure outside the view shows "Problem in say — Show me"', async () => {
  const mounted = await mountWithNotice(makeProject());

  fail(mounted, 'a1');

  expect(screen.getByText(/Problem in say/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Show me' })).toBeTruthy();
});

test('a placeholder outside the view is named without its plugin', async () => {
  const project = makeProject();
  project.blocks.a1 = { name: 'old-app.openpalette' };
  const mounted = await mountWithNotice(project);

  fail(mounted, 'a1');

  expect(screen.getByText(/Problem in openpalette/)).toBeTruthy();
});

test('a failure in view shows no notice', async () => {
  const mounted = await mountWithNotice(makeProject());

  fail(mounted, 'go');

  expect(screen.queryByRole('button', { name: 'Show me' })).toBeNull();
});

test('a failure behind something drawn over the blocks counts as out of view', async () => {
  const mounted = await mountWithNotice(makeProject());
  const card = document.createElement('section');
  card.dataset.coversBlocks = '';
  card.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 400 });
  document.body.append(card);

  fail(mounted, 'go');

  expect(screen.getByText(/Problem in start/)).toBeTruthy();
  card.remove();
});

test('a failure whose words lie behind something counts as out of view, though its block shows', async () => {
  const mounted = await mountWithNotice(makeProject());
  const card = document.createElement('section');
  card.dataset.coversBlocks = '';
  card.getBoundingClientRect = () => DOMRect.fromRect({ x: 200, y: 0, width: 400, height: 400 });
  document.body.append(card);

  fail(mounted, 'go');

  expect(screen.getByText(/Problem in start/)).toBeTruthy();
  card.remove();
});

test('"Show me" brings the failed block into view, focuses it, and the notice goes away', async () => {
  const mounted = await mountWithNotice(makeProject());
  fail(mounted, 'a1');

  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));

  const camera = mounted.editor.workspace.getState().camera;
  expect(camera.y).toBeLessThan(-2000);
  expect(mounted.editor.view.getState().focus).toEqual({ block: 'a1' });
  expect(screen.queryByRole('button', { name: 'Show me' })).toBeNull();
});

test('"Show me" pans the view only: it adds no edit step', async () => {
  const mounted = await mountWithNotice(makeProject());
  fail(mounted, 'a1');

  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));

  expect(mounted.source.read()).toEqual(makeProject());
});

test('scrolling the failed block into view clears the notice', async () => {
  const mounted = await mountWithNotice(makeProject());
  fail(mounted, 'a1');
  expect(screen.getByRole('button', { name: 'Show me' })).toBeTruthy();

  act(() => {
    mounted.editor.workspace.setState({ camera: { x: 0, y: -2900, zoom: 1 } });
  });

  expect(screen.queryByRole('button', { name: 'Show me' })).toBeNull();
});

test('a failure collapsed and off screen: "Show me" expands it and brings it into view in one step', async () => {
  const mounted = await mountWithNotice(collapseRepeat(makeProject()));
  fail(mounted, 'a1');

  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
  await settle();

  expect(mounted.source.read().blocks.r1?.collapsed).toBeUndefined();
  expect(mounted.editor.workspace.getState().camera.y).toBeLessThan(-2000);
  expect(mounted.editor.view.getState().focus).toEqual({ block: 'a1' });
  mounted.source.undo();
  expect(mounted.source.read()).toEqual(collapseRepeat(makeProject()));
});

test('"Show me" asks the window to show the blocks first', async () => {
  const mounted = await mountEditor(makeProject());
  const shown: string[] = [];
  render(<HiddenProblemNotice editor={mounted.editor} showBlocks={() => shown.push('blocks')} />);
  fail(mounted, 'a1');

  fireEvent.click(screen.getByRole('button', { name: 'Show me' }));

  expect(shown).toEqual(['blocks']);
});
