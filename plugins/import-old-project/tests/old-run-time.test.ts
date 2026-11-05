import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// Each old block becomes ours acting as the old block does while running, not only as its name says.

test('adding to the old color sets our colour, so shade and grey reset as the old setter does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['incrementOne', {}], 0, 0, [0, 2, null]],
    [2, ['color', {}], 0, 0, [1]],
  ];

  const { project } = await openAsProject('add-color.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'turtle.set-color',
    slots: { color: { block: 'b1p' } },
  });
});
