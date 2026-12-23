import { expect, test, vi } from 'vitest';
import { PICTURE, startMedia } from './start-media';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startMedia();

  expect(kernel.turnedOff).toEqual([]);
});

test('stopping the plugin leaves nothing behind and lets go of the file URLs', async () => {
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const world = await startMedia({ assets: [PICTURE] });
  await world.prepare();

  world.kernel.stopPlugins();

  for (const added of Object.values(world.kernel.registry)) expect(added.size).toBe(0);
  expect(revoke).toHaveBeenCalledTimes(1);
});

test("opening another project lets go of the last one's file URLs", async () => {
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockClear();
  const world = await startMedia({ assets: [PICTURE] });
  await world.prepare();

  world.kernel.messages.send('program.opened', {});
  await Promise.resolve(); // Messages arrive after the current step.

  expect(revoke).toHaveBeenCalledTimes(1);
});
