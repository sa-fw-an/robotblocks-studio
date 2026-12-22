import { createTestClock, LOOK_AHEAD_SECONDS, runHeadless } from '@rbs/engine';
import type { TestClock } from '@rbs/engine';
import type { CatalogEntry } from '@rbs/kernel';
import { definePlugin, PLUGIN_API_VERSION } from '@rbs/plugin-api';
import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { StageService } from '../../../plugins/stage/services';
import {
  linesOn,
  makeFakeStage,
  OFF_STAGE_POINTER,
} from '../../../plugins/turtle/tests/fake-stage';
import type { FakeStage } from '../../../plugins/turtle/tests/fake-stage';
import { catalog } from '../src/catalog';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import type { Base } from '../src/start-base';

type TestBlock = { name: string; slots: Record<string, PlainValue> };
type TestRun = { base: Base; clock: TestClock; stage: FakeStage };
// Makes the stage service the turtles use, from the fake that records what they book.
type StageMaker = (fake: FakeStage, api: PluginApi) => StageService;

const NOW = '2026-10-22T00:00:00Z';
const TICK_SECONDS = 0.025;
const MOST_TICKS = 1000;
const PRESSES = 20;

function forward(steps: number): TestBlock {
  return { name: 'turtle.forward', slots: { steps } };
}

function right(degrees: number): TestBlock {
  return { name: 'turtle.right', slots: { degrees } };
}

function wait(seconds: number): TestBlock {
  return { name: 'logic.wait', slots: { seconds } };
}

// Each stack is a `start` block holding these blocks in order. Stack n has the top id `s<n>`.
// Plugged blocks are added as they are, under their own ids.
function makeProjectText(stacks: TestBlock[][], plugged: Record<string, TestBlock> = {}): string {
  const blocks: Record<string, PlainValue> = { ...plugged };
  const stackList = stacks.map((stackBlocks, stackIndex) => {
    const top = `s${stackIndex + 1}`;
    const ids = stackBlocks.map((_block, blockIndex) => `${top}b${blockIndex + 1}`);
    const first = ids[0];
    blocks[top] = {
      name: 'logic.start',
      slots: { name: '' },
      inside: first === undefined ? {} : { do: first },
    };
    stackBlocks.forEach((block, blockIndex) => {
      const next = ids[blockIndex + 1];
      blocks[ids[blockIndex] ?? ''] = { ...block, ...(next === undefined ? {} : { next }) };
    });
    return { top, x: 20, y: 20 + stackIndex * 200 };
  });
  const plugins = ['logic', 'stage', 'turtle'].map((name) => ({ name, version: 1 }));
  const project = { format: 1, id: 'p_turtles', title: 'Turtles', created: NOW, modified: NOW };
  const contents = { plugins, settings: {}, pluginData: {}, assets: [], stacks: stackList, blocks };
  return JSON.stringify({ ...project, app: '0.1.0', ...contents });
}

// The real plugins, but the stage is a fake that records what turtle books.
function catalogWithFakeStage(fake: FakeStage, makeStage: StageMaker): CatalogEntry[] {
  const label = { name: 'stage', version: 1, api: PLUGIN_API_VERSION, title: '', description: '' };
  const fakeStagePlugin = definePlugin({
    start(api) {
      api.services.provide('stage', makeStage(fake, api));
      api.services.provide('stage.pointer', OFF_STAGE_POINTER);
      api.services.provide('stage.viewMenu', { offerSwitch: () => undefined });
    },
  });
  return [
    ...catalog.filter((entry) => entry.info.name !== 'stage'),
    { info: { ...label, needs: [] }, load: () => Promise.resolve(fakeStagePlugin) },
  ];
}

async function startTurtles(
  stacks: TestBlock[][],
  plugged: Record<string, TestBlock> = {},
  makeStage: StageMaker = (fake) => fake,
): Promise<TestRun> {
  const clock = createTestClock();
  const stage = makeFakeStage();
  const base = await startBase({
    catalog: catalogWithFakeStage(stage, makeStage),
    chosen: ['logic', 'turtle'],
    clock,
    timer: clock,
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    announce: () => undefined,
    notify: () => undefined,
    assets: NO_ASSETS,
    reportError: (error) => {
      throw error;
    },
  });
  const problems = base.program.open(makeProjectText(stacks, plugged));
  if (problems.length > 0) throw new Error(`The project has problems: ${JSON.stringify(problems)}`);
  // The turtles waiting before Play come once the opened message arrives. These tests are about what a run books.
  await Promise.resolve();
  stage.bookings.length = 0;
  return { base, clock, stage };
}

function spriteIds(stage: FakeStage): string[] {
  return stage.bookings.flatMap((booking) => (booking.kind === 'showSprite' ? [booking.id] : []));
}

function bookingTimes(stage: FakeStage) {
  return stage.bookings.map((booking) => [booking.kind, booking.at]);
}

// Ticks the test clock like the page's timer, until the run finishes.
function tickUntilStopped({ base, clock }: TestRun): void {
  for (let tick = 0; tick < MOST_TICKS && base.engine.status() !== 'stopped'; tick++) {
    clock.advance(TICK_SECONDS);
  }
  if (base.engine.status() !== 'stopped') throw new Error('The run is still running');
}

async function runLive(run: TestRun): Promise<void> {
  await run.base.engine.play(1);
  tickUntilStopped(run);
}

test('Turtle drawings are booked on the clock (not drawn "now"), checked with a fake stage service that records each booking and its time.', async () => {
  const run = await startTurtles([[forward(100), wait(0.5), right(90), wait(0.25), forward(50)]]);

  await runLive(run);

  expect(bookingTimes(run.stage)).toEqual([
    // Play takes the waiting turtle off, then its stack puts it at home.
    ['hideSprite', 0],
    ['showSprite', 0],
    ['draw', 0],
    ['showSprite', 0],
    ['showSprite', 0.5],
    ['draw', 0.75],
    ['showSprite', 0.75],
  ]);
});

test("Play puts every start stack's turtle at home before any of its blocks run", async () => {
  const run = await startTurtles([[wait(1), forward(10)], [wait(1)]]);

  await run.base.engine.play(1);

  const places = run.stage.bookings.map((booking) =>
    booking.kind === 'showSprite'
      ? { id: booking.id, time: booking.at, at: booking.sprite.at, heading: booking.sprite.heading }
      : booking.kind,
  );
  expect(places).toEqual([
    'hideSprite',
    'hideSprite',
    { id: 'turtle.s1', time: 0, at: { x: 0, y: 0 }, heading: 0 },
    { id: 'turtle.s2', time: 0, at: { x: 0, y: 0 }, heading: 0 },
  ]);
});

test('a headless run books the same drawings at the same times as a live run', async () => {
  const stacks = [[forward(100), wait(0.5), right(90), forward(50)]];
  const live = await startTurtles(stacks);
  const headless = await startTurtles(stacks);

  await runLive(live);
  await runHeadless(headless.base.runParts, { seed: 1 });

  // Only the live run has a waiting turtle to take off its stage first.
  const [first, ...drawings] = live.stage.bookings;
  expect(first).toEqual({ at: 0, kind: 'hideSprite', id: 'turtle.s1' });
  expect(headless.stage.bookings).toEqual(drawings);
});

test('Step mode moves every turtle one block at a time, in the fixed order.', async () => {
  const stacks = [
    [forward(10), wait(0.5), forward(10)],
    [forward(20), wait(0.25), forward(20), wait(0.5), forward(20)],
  ];
  const stepped = await startTurtles(stacks);
  const normal = await startTurtles(stacks);
  await runHeadless(normal.base.runParts, { seed: 1 });
  const movesPerPress: number[] = [];

  // A paused run never finishes, so press Step more times than the project has blocks.
  for (let press = 0; press < PRESSES; press++) {
    const movesBefore = spriteIds(stepped.stage).length;
    await stepped.base.engine.step(1);
    movesPerPress.push(spriteIds(stepped.stage).length - movesBefore);
  }

  // The first press starts the run, which puts both turtles at home before any block runs.
  expect(movesPerPress[0]).toBe(2);
  expect(movesPerPress.slice(1).every((moves) => moves <= 1)).toBe(true);
  expect(spriteIds(stepped.stage)).toEqual(spriteIds(normal.stage));
  expect(spriteIds(stepped.stage)).toEqual([
    'turtle.s1',
    'turtle.s2',
    'turtle.s1',
    'turtle.s2',
    'turtle.s2',
    'turtle.s1',
    'turtle.s2',
  ]);
});

test('Stop and re-run: turtles go home. The old turtle leaves the stage and draws from home again', async () => {
  const run = await startTurtles([[forward(100), wait(1), forward(20)]]);
  await run.base.engine.play(1);
  run.clock.advance(TICK_SECONDS);
  run.base.engine.stop();
  run.stage.bookings.length = 0;

  await runLive(run);

  expect(run.stage.bookings[0]).toEqual({ at: 0, kind: 'hideSprite', id: 'turtle.s1' });
  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
    ],
    [
      { x: 0, y: 100 },
      { x: 0, y: 120 },
    ],
  ]);
});

test("A clicked stack's turtle carries on from where it stopped; Play sends every turtle home", async () => {
  const run = await startTurtles([[forward(100)]]);
  await run.base.engine.clickStack('s1', 1);
  tickUntilStopped(run);
  await run.base.engine.clickStack('s1', 1);
  tickUntilStopped(run);

  await runLive(run);

  expect(linesOn(run.stage).map((line) => line[0])).toEqual([
    { x: 0, y: 0 },
    { x: 0, y: 100 },
    { x: 0, y: 0 },
  ]);
});

test('a plugged value outside 0 to 100 sets the shade to the nearest end', async () => {
  const run = await startTurtles(
    [[forward(150), { name: 'turtle.set-shade', slots: { shade: { block: 'p1' } } }, forward(1)]],
    { p1: { name: 'turtle.y', slots: {} } },
  );

  await runLive(run);

  const lastLine = run.stage.bookings.findLast((booking) => booking.kind === 'draw');
  expect(lastLine).toMatchObject({ drawing: { pen: { color: { shade: 100 } } } });
});

test('Drawing blocks work without Music loaded; Stage has no idea turtles exist.', async () => {
  const run = await startTurtles([[forward(100)]]);

  await runLive(run);

  expect(run.base.kernel.plugins.map(({ info }) => info.name).sort()).toEqual([
    'logic',
    'stage',
    'turtle',
  ]);
  expect(linesOn(run.stage)).toHaveLength(1);
  const stageLabel = catalog.find((entry) => entry.info.name === 'stage')?.info;
  expect(stageLabel?.needs).toEqual([]);
  expect(stageLabel?.optionalNeeds ?? []).not.toContain('turtle');
});

const TURTLES = 50;
const FRAMES = 120;
const FRAME_SECONDS = 1 / 60;
// Each frame a turtle draws a line and moves its sprite twice: once for forward, once for right.
const BOOKINGS_PER_TURTLE_FRAME = 3;
const BOOKINGS_PER_FRAME = TURTLES * BOOKINGS_PER_TURTLE_FRAME;
// The engine books one look-ahead early, plus the frame being worked out and the one shown.
const FRAMES_BOOKED_AHEAD = Math.ceil(LOOK_AHEAD_SECONDS / FRAME_SECONDS) + 2;
// A frame may show two frames' drawings when its time lands just past a wait.
const MOST_FRAMES_SHOWN_AT_ONCE = 2;

type BookingCount = { booked: number };

// Every frame each turtle moves, turns and waits for the next frame: one line and two sprite moves.
function drawingFrames(): TestBlock[] {
  return [...Array(FRAMES).keys()].flatMap(() => [forward(2), right(3), wait(FRAME_SECONDS)]);
}

// Like the real stage: each booking waits in the engine's queue until it is due.
function bookThroughQueue(count: BookingCount): StageMaker {
  return (fake, api) => ({
    ...fake,
    draw: (at, drawing) => {
      count.booked += 1;
      api.time.bookVisual(at, () => {
        fake.draw(at, drawing);
      });
    },
    showSprite: (at, id, sprite) => {
      count.booked += 1;
      api.time.bookVisual(at, () => {
        fake.showSprite(at, id, sprite);
      });
    },
  });
}

// A frame's time grows with the drawings it shows and the queue it searches, so those are counted.
// Counts give the same answer on a busy computer; the e2e test times the real page.
test('50 turtles drawing together stay under about 16 ms per screen frame (work counted per frame)', async () => {
  const stacks = [...Array(TURTLES).keys()].map(drawingFrames);
  const count: BookingCount = { booked: 0 };
  const run = await startTurtles(stacks, {}, bookThroughQueue(count));
  const shownPerFrame: number[] = [];
  const waitingPerFrame: number[] = [];

  await run.base.engine.play(1);
  for (let frame = 0; frame < FRAMES; frame++) {
    const shownBefore = run.stage.bookings.length;
    run.clock.advance(FRAME_SECONDS);
    run.base.engine.showDueDrawings();
    shownPerFrame.push(run.stage.bookings.length - shownBefore);
    waitingPerFrame.push(count.booked - run.stage.bookings.length);
  }

  expect(Math.max(...shownPerFrame)).toBeLessThanOrEqual(
    BOOKINGS_PER_FRAME * MOST_FRAMES_SHOWN_AT_ONCE,
  );
  expect(Math.max(...waitingPerFrame)).toBeLessThanOrEqual(
    BOOKINGS_PER_FRAME * FRAMES_BOOKED_AHEAD,
  );
  expect(linesOn(run.stage).length).toBeGreaterThan(TURTLES * (FRAMES - 10));
});
