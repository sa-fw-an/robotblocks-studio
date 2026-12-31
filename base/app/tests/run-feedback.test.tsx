// @vitest-environment happy-dom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { descriptionOf, findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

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

function showHighlight(mounted: MountedEditor, block: string | undefined): void {
  mounted.run.highlights.push({ thread: 1, block });
  act(() => {
    mounted.editor.feedback.showDueHighlights();
  });
}

test('the running block glows once its highlight is due', async () => {
  const mounted = await mountEditor(project);

  showHighlight(mounted, 'a1');

  expect(step().querySelector('path')?.style.filter).toContain('--block-toy-moves-highlight');
});

test('the glow goes when its thread ends', async () => {
  const mounted = await mountEditor(project);
  showHighlight(mounted, 'a1');

  showHighlight(mounted, undefined);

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

// Every JavaScript object has a `constructor`, so a plain look-up finds a failure that never happened.
test('a block whose id is constructor turns red, and is said out loud, only once it fails', async () => {
  const blocks = { constructor: { name: 'toy.step', slots: { far: 1 } } };
  const mounted = await mountEditor(makeToyProject(blocks, [{ top: 'constructor', x: 0, y: 0 }]));
  expect(step().className).not.toContain('is-failed');

  act(() => {
    mounted.run.send('run.blockFailed', { block: 'constructor', code: 'tooFar', params: {} });
  });
  await act(() => Promise.resolve());

  expect(step().className).toContain('is-failed');
  expect(mounted.announcer.read().assertive).toBe('Problem in step: That is too far.');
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

test('a glow that moves on in one stack does not draw another glowing stack again', async () => {
  const twoStacks = makeToyProject(
    {
      a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
      a2: { name: 'toy.step', slots: { far: 2 } },
      b1: { name: 'toy.stop' },
    },
    [
      { top: 'a1', x: 0, y: 0 },
      { top: 'b1', x: 400, y: 0 },
    ],
  );
  const mounted = await mountEditor(twoStacks);
  mounted.run.highlights.push({ thread: 2, block: 'b1' });
  showHighlight(mounted, 'a1');
  const other = mounted.editor.layoutsFor(mounted.source.read())[1];
  if (other === undefined) throw new Error('The second stack is not laid out');
  // Drawing a stack goes through its boxes.
  const drawBoxes = vi.spyOn(other.boxes, 'filter');

  showHighlight(mounted, 'a2');

  expect(drawBoxes).not.toHaveBeenCalled();
});

test('the looped block is marked until the loop ends, and a new pass keeps its glow', async () => {
  const mounted = await mountEditor(project);
  mounted.run.loopedBlock = 'a1';
  act(() => {
    mounted.run.send('run.started', {});
  });
  showHighlight(mounted, 'a1');
  act(() => {
    mounted.run.send('run.started', { isNextPass: true });
  });

  expect(descriptionOf(step())).toBe('This block plays again and again.');
  expect(step().querySelector('path')?.style.filter).toContain('--block-toy-moves-highlight');

  act(() => {
    mounted.run.send('run.stopped', {});
  });
  expect(screen.queryByRole('img', { name: 'This block plays again and again.' })).toBeNull();
});
