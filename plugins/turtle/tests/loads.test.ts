import { expect, test } from 'vitest';
import { startTurtle } from './start-turtle';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startTurtle({ isMusicOn: false });

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind, and it stops hearing clicks', async () => {
  const world = await startTurtle({ isMusicOn: false });

  world.kernel.stopPlugins();
  world.click('turtle.s1');

  for (const added of Object.values(world.kernel.registry)) expect(added.size).toBe(0);
  expect(world.shownBlocks).toEqual([]);
});
