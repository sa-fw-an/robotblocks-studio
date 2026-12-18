import { expect, test } from 'vitest';
import { openAsProject, SMALL_SONG } from './old-files';

test('the report names each kind of block this app lacks once, and counts every one', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['displaygrid', {}], 0, 0, [0, 2]],
    [2, ['midi', {}], 0, 0, [1, 3]],
    [3, ['displaygrid', {}], 0, 0, [2, null]],
  ];

  const { reportLines } = await openAsProject('two-kinds.tb', JSON.stringify(blocks));

  expect(reportLines).toHaveLength(1);
  expect(reportLines?.[0]).toContain("uses 3 blocks this app doesn't have");
  expect(reportLines?.[0]).toMatch(/: displaygrid, midi\.$/);
});

test('a project that converts fully has nothing to report', async () => {
  const { reportLines } = await openAsProject('song.tb', JSON.stringify(SMALL_SONG));

  expect(reportLines).toEqual([]);
});
