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

test('a stopped plugin no longer hears the server come back, so it can not take the place of the running one', async () => {
  const watchers = new Set<object>();
  const kernel = await startRooms(undefined, {}, watchers);
  expect(watchers.size).toBe(1);

  kernel.stopPlugins();

  expect(watchers.size).toBe(0);
});
