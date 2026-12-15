import type { BlockId } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { findStage } from '../../../plugins/stage/stage-booking';
import { findPointer, pressPointer } from '../../../plugins/stage/stage-pointer';
import {
  hearMessages,
  messagesDelivered,
  openProject,
  printedLines,
  startTestBase,
} from './test-base';
import { NO_TOOL_WINDOWS } from '../src/start-base';
import type { TestBase } from './test-base';

const TICK_SECONDS = 0.025;
const TICKS_TO_SHOW_TURTLE = 20;

// Yertle stands at home; a second stack prints when Yertle is clicked, so the run listens until Stop.
const PROJECT = {
  format: 1,
  id: 'p_turtle_clicks',
  title: 'Turtle clicks',
  created: '2026-11-05T00:00:00Z',
  modified: '2026-11-05T00:00:00Z',
  app: '0.8.6',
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
    s2: { name: 'sensors.when-turtle-clicked', slots: { turtle: 'Yertle' }, inside: { do: 'p1' } },
    p1: { name: 'logic.print', slots: { value: 'clicked' } },
  },
};

async function startWithTurtle(): Promise<{ base: TestBase; shownBlocks: BlockId[] }> {
  const shownBlocks: BlockId[] = [];
  const base = await startTestBase(['logic', 'stage', 'turtle', 'sensors'], [], {
    toolWindows: { ...NO_TOOL_WINDOWS, showBlock: (id) => shownBlocks.push(id) },
  });
  openProject(base, JSON.stringify(PROJECT));
  await base.engine.play(1);
  for (let tick = 0; tick < TICKS_TO_SHOW_TURTLE; tick++) base.clock.advance(TICK_SECONDS);
  // The App shows due drawings on each screen frame; here, once, so the turtle is on the stage.
  base.engine.showDueDrawings();
  return { base, shownBlocks };
}

// A press and a let-go on the turtle at home, as the stage view tells the pointer.
async function clickTurtle(base: TestBase): Promise<void> {
  const api = base.kernel.apiFor('stage');
  const picture = findStage(api).picture;
  pressPointer(findPointer(api), picture, { x: 0, y: 0 }, true);
  pressPointer(findPointer(api), picture, { x: 0, y: 0 }, false);
  for (let tick = 0; tick < TICKS_TO_SHOW_TURTLE; tick++) base.clock.advance(TICK_SECONDS);
  await messagesDelivered();
}

test('a click on a turtle while the program runs still starts its `when turtle clicked` stack', async () => {
  const { base, shownBlocks } = await startWithTurtle();
  const printed = hearMessages(base, 'logic.printed');

  await clickTurtle(base);

  expect(printedLines(printed)).toEqual(['clicked']);
  expect(shownBlocks).toEqual([]);
});

test('a click on a turtle after Stop shows its stack and runs nothing', async () => {
  const { base, shownBlocks } = await startWithTurtle();
  const printed = hearMessages(base, 'logic.printed');
  base.engine.stop();

  await clickTurtle(base);

  expect(shownBlocks).toEqual(['s1']);
  expect(printedLines(printed)).toEqual([]);
});
