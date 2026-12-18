// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { descriptionOf, findBlock, mountEditor } from './editor-mount';

afterEach(cleanup);

const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

function step(): HTMLElement {
  return findBlock('step 1');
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

test('a failed block shows a red outline and its plugin message, read as its description', async () => {
  const mounted = await mountEditor(project);

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });

  expect(step().className).toContain('is-failed');
  expect(descriptionOf(step())).toBe('That is too far.');
});

test("a failed block's outline takes the theme's error colour", async () => {
  const mounted = await mountEditor(project);

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });

  expect(step().querySelector('path')?.style.stroke).toBe('var(--ui-error)');
});

test('a new error is said out loud through the one announcer, as assertive', async () => {
  const mounted = await mountEditor(project);

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });
  await act(() => Promise.resolve());

  expect(mounted.announcer.read().assertive).toBe('Problem in step: That is too far.');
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

  expect(descriptionOf(step())).toBe('This needs a number, but got cat.');
});

test('the error clears on the next Play', async () => {
  const mounted = await mountEditor(project);
  act(() => {
    mounted.run.send('run.blockFailed', { block: 'a1', code: 'tooFar', params: {} });
  });

  act(() => {
    mounted.run.send('run.started', {});
  });

  expect(step().hasAttribute('aria-describedby')).toBe(false);
});
