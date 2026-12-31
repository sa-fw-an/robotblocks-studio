import { expect, test } from 'vitest';
import { startTurtle } from './start-turtle';

test('only a turtle can be dragged, and only while the program is stopped', async () => {
  const world = await startTurtle();
  const sprites = ['turtle.s1', 'turtle-note.1', 'media.s1.1'];
  expect(sprites.map((sprite) => world.canDrag(sprite))).toEqual([true, false, false]);
  world.run.status = 'running';
  expect(world.canDrag('turtle.s1')).toBe(false);
  world.run.status = 'paused';
  expect(world.canDrag('turtle.s1')).toBe(false);
});
