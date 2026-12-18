import { expect, test } from 'vitest';
import { startTurtle } from './start-turtle';

test('a turtle can be dragged while the program is stopped', async () => {
  const world = await startTurtle();

  expect(world.canDrag('turtle.s1')).toBe(true);
});

test('a turtle cannot be dragged while the program runs or is paused', async () => {
  const world = await startTurtle();

  world.run.status = 'running';
  const isDraggableRunning = world.canDrag('turtle.s1');
  world.run.status = 'paused';

  expect([isDraggableRunning, world.canDrag('turtle.s1')]).toEqual([false, false]);
});

test('a ♪ or a shown picture cannot be dragged', async () => {
  const world = await startTurtle();

  expect([world.canDrag('turtle-note.1'), world.canDrag('media.s1.1')]).toEqual([false, false]);
});
