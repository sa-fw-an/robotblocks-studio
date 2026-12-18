import type { BlockId } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { findStage } from '../../../plugins/stage/stage-booking';
import { findPointer, movePointer, pressPointer } from '../../../plugins/stage/stage-pointer';
import { openProject, startTestBase } from './test-base';
import { NO_TOOL_WINDOWS } from '../src/start-base';
import type { TestBase } from './test-base';

const TICK_SECONDS = 0.025;
const TICKS_TO_SHOW_TURTLE = 20;

// Yertle stands at home; a second stack waits for a key, so the run goes on until Stop.
const PROJECT = {
  format: 1,
  id: 'p_turtle_dragging',
  title: 'Turtle dragging',
  created: '2026-12-17T00:00:00Z',
  modified: '2026-12-17T00:00:00Z',
  app: '0.9.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [
    { top: 's1', x: 20, y: 20 },
    { top: 's2', x: 320, y: 20 },
  ],
  blocks: {
    s1: { name: 'logic.start', slots: { name: 'Yertle' } },
    s2: { name: 'sensors.when-turtle-clicked', slots: { turtle: 'Yertle' } },
  },
};

async function playAndShowTurtle(base: TestBase): Promise<void> {
  await base.engine.play(1);
  for (let tick = 0; tick < TICKS_TO_SHOW_TURTLE; tick++) base.clock.advance(TICK_SECONDS);
  // The App shows due drawings on each screen frame; here, once, so the turtle is on the stage.
  base.engine.showDueDrawings();
}

async function startWithTurtle(): Promise<{ base: TestBase; shownBlocks: BlockId[] }> {
  const shownBlocks: BlockId[] = [];
  const base = await startTestBase(['logic', 'stage', 'turtle', 'sensors'], [], {
    toolWindows: { ...NO_TOOL_WINDOWS, showBlock: (id) => shownBlocks.push(id) },
  });
  openProject(base, JSON.stringify(PROJECT));
  await playAndShowTurtle(base);
  return { base, shownBlocks };
}

// Presses on the turtle at home, moves to (200, 100) and lets go, as the stage view tells the pointer.
function dragTurtle(base: TestBase): void {
  const api = base.kernel.apiFor('stage');
  const picture = findStage(api).picture;
  pressPointer(findPointer(api), picture, { x: 0, y: 0 }, true);
  movePointer(findPointer(api), picture, { x: 200, y: 100 });
  pressPointer(findPointer(api), picture, { x: 200, y: 100 }, false);
}

function turtleOnScreen(base: TestBase) {
  return findStage(base.kernel.apiFor('stage')).picture.sprites.get('turtle.s1')?.at;
}

test('after Stop, dragging a turtle moves it on the stage and shows no stack', async () => {
  const { base, shownBlocks } = await startWithTurtle();
  base.engine.stop();

  dragTurtle(base);

  expect(turtleOnScreen(base)).toEqual({ x: 200, y: 100 });
  expect(shownBlocks).toEqual([]);
});

test('while the program runs, a turtle cannot be dragged', async () => {
  const { base } = await startWithTurtle();

  dragTurtle(base);

  expect(turtleOnScreen(base)).toEqual({ x: 0, y: 0 });
});

test('a dropped turtle starts at its new place on the next Play', async () => {
  const { base } = await startWithTurtle();
  base.engine.stop();
  dragTurtle(base);

  await playAndShowTurtle(base);

  expect(turtleOnScreen(base)).toEqual({ x: 200, y: 100 });
});

test('undoing a drop puts the turtle back at home on the stage at once, and the project as it was', async () => {
  const { base } = await startWithTurtle();
  base.engine.stop();
  const before = JSON.stringify(base.program.read().pluginData);
  // Messages arrive after the current step, so each change is told before the next.
  dragTurtle(base);
  await Promise.resolve();

  base.program.undo();
  await Promise.resolve();

  expect(turtleOnScreen(base)).toEqual({ x: 0, y: 0 });
  expect(JSON.stringify(base.program.read().pluginData)).toBe(before);
});
