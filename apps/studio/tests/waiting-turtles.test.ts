import { expect, test } from 'vitest';
import type { EditStep, PlainObject } from '@rbs/plugin-api';
import { clearFromButton, findStage } from '../../../plugins/stage/stage-booking';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const PLACE = { x: 60, y: -40, heading: 90 };

function projectText(pluginData: PlainObject = {}): string {
  return JSON.stringify({
    format: 1,
    id: 'p_waiting',
    title: 'Waiting turtles',
    created: '2026-12-22T00:00:00Z',
    modified: '2026-12-22T00:00:00Z',
    app: '0.10.1',
    plugins: [],
    settings: {},
    pluginData,
    assets: [],
    stacks: [
      { top: 's1', x: 20, y: 20 },
      { top: 'r1', x: 320, y: 20 },
    ],
    blocks: {
      s1: { name: 'logic.start', slots: { name: '' }, inside: { do: 'f1' } },
      f1: { name: 'turtle.forward', slots: { steps: 100 } },
      r1: { name: 'turtle.right', slots: { degrees: 90 } },
    },
  });
}

async function openStopped(pluginData?: PlainObject): Promise<TestBase> {
  const base = await startTestBase(['logic', 'stage', 'turtle']);
  openProject(base, projectText(pluginData));
  await showNow(base);
  return base;
}

// Messages arrive after the current step, and the App shows due drawings on each screen frame.
async function showNow(base: TestBase): Promise<void> {
  await Promise.resolve();
  base.engine.showDueDrawings();
}

function turtlesOnStage(base: TestBase) {
  const { sprites } = findStage(base.kernel.apiFor('stage')).picture;
  return [...sprites].map(([id, { at, heading }]) => ({ id, ...at, heading }));
}

function addStart(id: string): EditStep {
  return {
    label: 'Add start',
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block: { name: 'logic.start', slots: { name: '' } } },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 400 } },
    ],
    focus: [id],
  };
}

test("before the first Play, a start stack's turtle waits at home, and a stack with no start has none", async () => {
  const base = await openStopped();

  expect(turtlesOnStage(base)).toEqual([{ id: 'turtle.s1', x: 0, y: 0, heading: 0 }]);
});

test('a waiting turtle stands at its saved start place', async () => {
  const base = await openStopped({ turtle: { startPlaces: { s1: PLACE } } });

  expect(turtlesOnStage(base)).toEqual([{ id: 'turtle.s1', ...PLACE }]);
});

test('a new start block shows its turtle at once, and undo takes it off again', async () => {
  const base = await openStopped();

  base.program.apply(addStart('s2'));
  await showNow(base);
  const withNew = turtlesOnStage(base).map(({ id }) => id);
  base.program.undo();
  await showNow(base);

  expect(withNew).toEqual(['turtle.s1', 'turtle.s2']);
  expect(turtlesOnStage(base).map(({ id }) => id)).toEqual(['turtle.s1']);
});

test("the stage's Clear leaves the turtle waiting at home", async () => {
  const base = await openStopped({ turtle: { startPlaces: { s1: PLACE } } });

  clearFromButton(base.kernel.apiFor('stage'));
  await showNow(base);

  expect(turtlesOnStage(base)).toEqual([{ id: 'turtle.s1', x: 0, y: 0, heading: 0 }]);
});
