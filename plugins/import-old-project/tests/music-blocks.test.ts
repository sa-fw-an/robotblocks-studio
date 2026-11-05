import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

test('an old rhythm2 of 3 × 1/8 plays three eighth notes, since its second value is a note value', async () => {
  const blocks = [
    [0, ['rhythm2', {}], 0, 0, [null, 1, 2, null]],
    [1, ['number', { value: 3 }], 0, 0, [0]],
    [2, ['divide', {}], 0, 0, [0, 3, 4]],
    [3, ['number', { value: 1 }], 0, 0, [2]],
    [4, ['number', { value: 8 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('rhythm.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'music.rhythm', slots: { count: 3, value: '1/8' } });
});

test('an old noise name, saved as noise2, becomes our brown noise', async () => {
  const blocks = [
    [0, ['playnoise', {}], 0, 0, [null, 1, null]],
    [1, ['noisename', { value: 'noise2' }], 0, 0, [0]],
  ];

  const { project } = await openAsProject('noise.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'drums.play-noise', slots: { noise: 'brown-noise' } });
});

test('the older rhythm block still reads its second value as the bottom of a fraction', async () => {
  const blocks = [
    [0, ['rhythm', {}], 0, 0, [null, 1, 2, null]],
    [1, ['number', { value: 3 }], 0, 0, [0]],
    [2, ['number', { value: 8 }], 0, 0, [0]],
  ];

  const { project } = await openAsProject('rhythm.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'music.rhythm', slots: { count: 3, value: '1/8' } });
});
