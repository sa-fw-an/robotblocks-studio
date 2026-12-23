import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import forward from '../blocks/forward';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { lastSpriteOn } from './fake-stage';
import { startTurtle } from './start-turtle';
import type { TurtleWorld } from './start-turtle';

const START = { name: 'logic.start' };

function projectWith(pluginData: Project['pluginData'] = {}): Project {
  return { ...EMPTY_PROJECT, blocks: { s1: START, s2: START }, pluginData };
}

// Messages arrive after the current step, so this waits one step.
async function send(world: TurtleWorld, name: string) {
  world.kernel.messages.send(name, {});
  await Promise.resolve();
}

test('dropping a turtle saves its start place as one undoable edit step', async () => {
  const world = await startTurtle();
  world.program.project = projectWith();

  world.drop('turtle.s1', { x: 50.4, y: -20 });

  expect(world.program.applied).toEqual([
    {
      label: 'turtle.edits.moveStart',
      source: 'user',
      changes: [
        {
          kind: 'setPluginData',
          plugin: 'turtle',
          before: undefined,
          after: { startPlaces: { s1: { x: 50, y: -20, heading: 0 } } },
        },
      ],
      focus: [],
    },
  ]);
});

test('a drop keeps the heading a place had, and forgets the places of deleted stacks', async () => {
  const world = await startTurtle();
  const saved = { s1: { x: 1, y: 2, heading: 90 }, gone: { x: 3, y: 4, heading: 0 } };
  world.program.project = projectWith({ turtle: { startPlaces: saved } });

  world.drop('turtle.s1', { x: 10, y: 10 });

  expect(world.program.project.pluginData.turtle).toEqual({
    startPlaces: { s1: { x: 10, y: 10, heading: 90 } },
  });
});

test('a turtle left from a deleted stack saves nothing when dropped', async () => {
  const world = await startTurtle();
  world.program.project = projectWith();

  world.drop('turtle.gone', { x: 10, y: 10 });

  expect(world.program.applied).toEqual([]);
});

test('Play starts a turtle at its saved place, facing its saved heading', () => {
  const run = makeFakeRun();
  run.project = projectWith({ turtle: { startPlaces: { s1: { x: 50, y: -20, heading: 90 } } } });

  runBlock(forward, makeFakeThread(run, 's1'), { steps: 10 });

  expect(lastSpriteOn(run.stage)).toMatchObject({ at: { x: 60, y: -20 }, heading: 90 });
});

test('a turtle with no saved place starts at the centre', () => {
  const run = makeFakeRun();
  run.project = projectWith({ turtle: { startPlaces: { s1: { x: 50, y: -20, heading: 0 } } } });

  runBlock(forward, makeFakeThread(run, 's2'), { steps: 10 });

  expect(lastSpriteOn(run.stage)?.at).toEqual({ x: 0, y: 10 });
});

test('undoing a drop while stopped puts the turtle back at the centre on the stage at once', async () => {
  const world = await startTurtle();
  world.program.project = projectWith();
  world.drop('turtle.s1', { x: 50, y: 0 });
  await send(world, 'program.changed');

  world.program.project = projectWith();
  await send(world, 'program.changed');

  expect(world.stage.placed).toEqual([{ id: 'turtle.s1', at: { x: 0, y: 0 } }]);
});

test("the stage's Clear forgets every start place, as one edit step", async () => {
  const world = await startTurtle();
  world.program.project = projectWith({
    turtle: { startPlaces: { s1: { x: 5, y: 5, heading: 0 } } },
  });

  await send(world, 'stage.cleared');

  expect(world.program.applied.map((step) => step.label)).toEqual(['turtle.edits.forgetStarts']);
  expect(world.program.project.pluginData.turtle).toBeUndefined();
});

test("the stage's Clear makes no edit step when no place is saved", async () => {
  const world = await startTurtle();
  world.program.project = projectWith();

  await send(world, 'stage.cleared');

  expect(world.program.applied).toEqual([]);
});
