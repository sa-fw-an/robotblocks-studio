// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import * as blockWords from '../src/access/block-words';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';

// Each drawn block names itself once per redraw, so counting the names counts the redraws.
vi.mock('../src/access/block-words', async (importOriginal) => {
  const real = await importOriginal<typeof blockWords>();
  return { ...real, describeBlock: vi.fn(real.describeBlock) };
});

afterEach(cleanup);

// start → [a1, a2, a3]
const project = makeToyProject(
  {
    go: { name: 'toy.start', inside: { do: 'a1' } },
    a1: { name: 'toy.step', slots: { far: 1 }, next: 'a2' },
    a2: { name: 'toy.step', slots: { far: 2 }, next: 'a3' },
    a3: { name: 'toy.say', slots: { words: 'hi' } },
  },
  [{ top: 'go', x: 0, y: 0 }],
);

test('a focus move redraws only the block it leaves and the block it enters', async () => {
  await mountEditor(project);
  const user = userEvent.setup();
  act(() => {
    findBlock('start').focus();
  });
  const describeBlock = vi.mocked(blockWords.describeBlock);
  describeBlock.mockClear();

  await user.keyboard('{ArrowRight}');

  const redrawn = new Set(describeBlock.mock.calls.map(([, id]) => id));
  expect(redrawn).toEqual(new Set(['go', 'a1']));
});
