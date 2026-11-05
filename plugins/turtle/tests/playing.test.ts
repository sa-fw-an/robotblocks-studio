import { expect, test } from 'vitest';
import forward from '../blocks/forward';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import type { FakeThread } from './fake-ctx';
import type { FakeStage } from './fake-stage';
import { startTurtle } from './start-turtle';

// Each thread's turtle steps forward once, so it is on the stage.
function threadsOnStage(stage: FakeStage, stacks: string[]): FakeThread[] {
  const run = makeFakeRun(stage);
  return stacks.map((stack) => {
    const thread = makeFakeThread(run, stack);
    runBlock(forward, thread, { steps: 10 });
    return thread;
  });
}

function bookingsAfterMoves(stage: FakeStage) {
  return stage.bookings.filter((booking) => booking.kind !== 'draw' && booking.at > 0);
}

test("a played note books a pulse and a ♪ for that thread's turtle at the note's time", async () => {
  const world = await startTurtle();
  const [thread] = threadsOnStage(world.stage, ['s1']);
  if (thread === undefined) throw new Error('No thread');

  world.playNote(thread.ctx, 1);

  // Matched in part: the ♪ picture's own text is left out.
  expect(bookingsAfterMoves(world.stage)).toMatchObject([
    { at: 1, kind: 'effect', id: 'turtle.s1', effect: { kind: 'grow', seconds: 0.25 } },
    {
      at: 1,
      kind: 'showSprite',
      id: 'turtle-note.1',
      sprite: { at: { x: 14, y: 42 }, heading: 0, size: 18, layer: 'actor' },
    },
    { at: 1, kind: 'effect', id: 'turtle-note.1', effect: { kind: 'rise', seconds: 0.8 } },
    { at: 1.8, kind: 'hideSprite', id: 'turtle-note.1' },
  ]);
});

test('two threads pulse their own turtles', async () => {
  const world = await startTurtle();
  const threads = threadsOnStage(world.stage, ['s1', 's2']);

  for (const thread of threads) world.playNote(thread.ctx, 1);

  const grown = world.stage.bookings.flatMap((booking) =>
    booking.kind === 'effect' && booking.effect.kind === 'grow' ? [booking.id] : [],
  );
  expect(grown).toEqual(['turtle.s1', 'turtle.s2']);
});

test('a turtle that only moves books no pulse and no ♪', async () => {
  const world = await startTurtle();
  threadsOnStage(world.stage, ['s1']);

  const kinds = world.stage.bookings.map((booking) => booking.kind);

  expect(kinds).not.toContain('effect');
  expect(kinds).not.toContain('hideSprite');
});

test('a thread whose turtle is not on the stage pulses nothing', async () => {
  const world = await startTurtle();
  const thread = makeFakeThread(makeFakeRun(world.stage), 's1');

  world.playNote(thread.ctx, 1);

  expect(world.stage.bookings).toEqual([]);
});

test('quick notes float at most three ♪ over one turtle at once', async () => {
  const world = await startTurtle();
  const [thread] = threadsOnStage(world.stage, ['s1']);
  if (thread === undefined) throw new Error('No thread');

  for (const start of [1, 1.1, 1.2, 1.3, 2]) world.playNote(thread.ctx, start);

  const marks = world.stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' && booking.id.startsWith('turtle-note.') ? [booking.at] : [],
  );
  expect(marks).toEqual([1, 1.1, 1.2, 2]);
});

test('stopping the plugin stops it hearing notes', async () => {
  const world = await startTurtle();
  const [thread] = threadsOnStage(world.stage, ['s1']);
  if (thread === undefined) throw new Error('No thread');
  const bookingsBefore = world.stage.bookings.length;

  world.kernel.stopPlugins();
  world.playNote(thread.ctx, 1);

  expect(world.stage.bookings).toHaveLength(bookingsBefore);
});
