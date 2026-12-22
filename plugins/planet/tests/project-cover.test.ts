import { expect, test } from 'vitest';
import { coverBlocks } from '../tools/project-cover';

test('a project keeps the same cover, and other projects get others', () => {
  const names = ['rain-song', 'bus-song', 'square-spiral', 'my-tune', 'fork-rain'];

  const covers = names.map((name) => JSON.stringify(coverBlocks(name)));

  expect(JSON.stringify(coverBlocks('rain-song'))).toBe(covers[0]);
  expect(new Set(covers).size).toBe(names.length);
});

test('the three blocks of a cover have three colours', () => {
  for (const name of ['rain-song', 'bus-song', 'square-spiral', 'my-tune', '雨の歌', '']) {
    expect(new Set(coverBlocks(name).map((block) => block.color)).size).toBe(3);
  }
});
