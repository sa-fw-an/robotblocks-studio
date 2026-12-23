import { expect, test } from 'vitest';
import { startRooms } from './start-rooms';

test('the plugin loads and starts with only its needs, and adds its tool with a toolbar button', async () => {
  const kernel = await startRooms();

  expect(kernel.turnedOff).toEqual([]);
  expect([...kernel.registry.tools.keys()]).toEqual(['rooms.room']);
  expect(kernel.registry.pieces.get('rooms.room')).toMatchObject({ space: 'toolbar.end' });
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startRooms();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
