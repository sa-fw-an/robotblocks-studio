import { expect, test } from 'vitest';
import { clearProjectChanges } from '../src/index';
import type { Project } from '../src/index';
import { EMPTY_PROJECT } from './empty-project';

test('clearing a project takes away its stacks, last first, then every block', () => {
  const project: Project = {
    ...EMPTY_PROJECT,
    stacks: [
      { top: 'a', x: 0, y: 0 },
      { top: 'b', x: 0, y: 100 },
    ],
    blocks: { a: { name: 'sea.start' }, b: { name: 'sea.wave' } },
  };

  expect(clearProjectChanges(project).map((change) => change.kind)).toEqual([
    'removeStack',
    'removeStack',
    'removeBlock',
    'removeBlock',
  ]);
  expect(clearProjectChanges(project)[0]).toMatchObject({ kind: 'removeStack', index: 1 });
});
