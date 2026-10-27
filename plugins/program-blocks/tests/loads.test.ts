import { expect, test } from 'vitest';
import { startProgramBlocks } from './start-program-blocks';

test('the plugin loads and starts with only its needs', async () => {
  const kernel = await startProgramBlocks();

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startProgramBlocks();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
