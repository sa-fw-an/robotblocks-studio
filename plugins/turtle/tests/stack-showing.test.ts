import { expect, test } from 'vitest';
import { startTurtle } from './start-turtle';

test("a click on a turtle while the program is stopped shows its stack's top block", async () => {
  const world = await startTurtle();

  world.click('turtle.s1');

  expect(world.shownBlocks).toEqual(['s1']);
});

test('a click on a turtle while the program runs or is paused is left to the program', async () => {
  const world = await startTurtle();

  world.run.status = 'running';
  world.click('turtle.s1');
  world.run.status = 'paused';
  world.click('turtle.s1');

  expect(world.shownBlocks).toEqual([]);
});

test('a click on the bare stage, a ♪ or a shown picture shows no stack', async () => {
  const world = await startTurtle();

  for (const sprite of [undefined, 'turtle-note.1', 'media.s1.1']) world.click(sprite);

  expect(world.shownBlocks).toEqual([]);
});
