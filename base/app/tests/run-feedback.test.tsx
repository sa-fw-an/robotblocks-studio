// @vitest-environment happy-dom
import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(cleanup);

const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

function step(): HTMLElement {
  return within(screen.getByRole('tree', { name: 'Workspace' })).getByRole('treeitem', {
    name: 'step 1',
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => {
      resolve();
    }),
  );
}

test('the running block glows once its highlight is due', async () => {
  const mounted = await mountEditor(project);

  mounted.run.highlights.push({ thread: 1, block: 'a1' });
  await act(nextFrame);

  expect(step().querySelector('path')?.style.filter).toContain('--block-toy-moves-highlight');
});

test('the glow goes when its thread ends', async () => {
  const mounted = await mountEditor(project);
  mounted.run.highlights.push({ thread: 1, block: 'a1' });
  await act(nextFrame);

  mounted.run.highlights.push({ thread: 1, block: undefined });
  await act(nextFrame);

  expect(step().querySelector('path')?.style.filter).toBe('');
});

test('a failed block shows a red outline and its plugin message', async () => {
  const mounted = await mountEditor(project);

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });

  expect(step().className).toContain('is-failed');
  expect(within(step()).getByRole('alert').textContent).toBe('That is too far.');
});

test("an engine error uses the base's own words", async () => {
  const mounted = await mountEditor(project);

  act(() => {
    mounted.run.send('run.blockFailed', {
      block: 'a1',
      code: 'needsNumber',
      params: { value: 'cat' },
    });
  });

  expect(within(step()).getByRole('alert').textContent).toBe('This needs a number, but got cat.');
});

test('the error clears on the next Play', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });

  act(() => {
    mounted.run.send('run.started', {});
  });

  expect(within(step()).queryByRole('alert')).toBeNull();
});
