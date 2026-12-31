import type { ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { upgrades } from '../upgrades';

test('an old project’s empty file slots become empty files, and nothing else changes', () => {
  const blocks: Record<string, ProjectBlock> = {
    image: { name: 'media.image', slots: { file: '', size: 100 } },
    sound: { name: 'media.play-sound-file', slots: { file: '' } },
    chosen: { name: 'media.image', slots: { file: { asset: 'a1' } } },
    heap: { name: 'data.load-heap', slots: { file: '' } },
  };
  const project = { ...EMPTY_PROJECT, blocks: structuredClone(blocks) };

  for (const step of upgrades) step.run(project);

  expect(project.blocks).toEqual({
    ...blocks,
    image: { name: 'media.image', slots: { file: { asset: '' }, size: 100 } },
    sound: { name: 'media.play-sound-file', slots: { file: { asset: '' } } },
  });
});
