import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// An old note value like 1/4: a divide block with this id, its two numbers after it.
function noteValue(id: number, around: number, bottom: number): unknown[] {
  return [
    [id, 'divide', 0, 0, [around, id + 1, id + 2]],
    [id + 1, ['number', { value: 1 }], 0, 0, [id]],
    [id + 2, ['number', { value: bottom }], 0, 0, [id]],
  ];
}

test('an old quintuplet, saved as a simple tuplet of 5, fits 5 notes into its note value', async () => {
  const blocks = [
    [0, 'stuplet', 0, 0, [null, 1, 2, 5]],
    [1, ['number', { value: 5 }], 0, 0, [0]],
    ...noteValue(2, 0, 2),
    [5, 'vspace', 0, 0, [0, 6]],
    [6, 'rest2', 0, 0, [5, null]],
  ];

  const { project, reportLines } = await openAsProject('quintuplet.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({
    name: 'music.simple-tuplet',
    slots: { count: 5, value: '1/2' },
    next: 'b6',
  });
  expect(reportLines).toEqual([]);
});

test('an old tuplet4 fits the rhythms inside into its one note value', async () => {
  const blocks = [
    [0, 'tuplet4', 0, 0, [null, 1, 4, 9]],
    ...noteValue(1, 0, 4),
    [4, 'rhythm2', 0, 0, [0, 5, 6, null]],
    [5, ['number', { value: 6 }], 0, 0, [4]],
    ...noteValue(6, 4, 16),
    [9, 'rest2', 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('tuplet.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({
    name: 'music.tuplet',
    slots: { value: '1/4' },
    inside: { do: 'b4' },
    next: 'b9',
  });
  expect(project.blocks.b4?.slots).toEqual({ count: 6, value: '1/16' });
});

test('an old skip notes of 2 keeps its number: one note sounds, then 2 are quiet', async () => {
  const blocks = [
    [0, 'skipnotes', 0, 0, [null, 1, 2, 5]],
    [1, ['number', { value: 2 }], 0, 0, [0]],
    [2, 'newnote', 0, 0, [0, 3, null, null]],
    [3, ['number', { value: 0.25 }], 0, 0, [2]],
    [5, 'hidden', 0, 0, [0, 6]],
    [6, 'rest2', 0, 0, [5, null]],
  ];

  const { project } = await openAsProject('skip.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({
    name: 'music.skip-notes',
    slots: { every: 2 },
    inside: { do: 'b2' },
    next: 'b6',
  });
});
