import { expect, test } from 'vitest';
import { startTurtle } from './start-turtle';

test('stopping the plugin leaves nothing behind, and it stops hearing clicks', async () => {
  const world = await startTurtle({ isMusicOn: false });

  world.kernel.stopPlugins();
  world.click('turtle.s1');

  for (const added of Object.values(world.kernel.registry)) expect(added.size).toBe(0);
  expect(world.shownBlocks).toEqual([]);
});
