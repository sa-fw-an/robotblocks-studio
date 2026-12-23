import { runHeadless } from '@rbs/engine';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { openAsProject } from '../../../plugins/import-old-project/tests/old-files';
import { openProject, startTestBase } from './test-base';

const PLUGINS = ['logic', 'stage', 'turtle'];
// Far past the top of the stage, which is 900 high, so a turtle that wraps comes back in from the bottom.
const FAR_STEPS = 1000;
const WRAPPED_Y = 100;

type SavedPlugin = { name: string; version: number };

// A project saved with these plugins listed: Start, then forward far off the top of the stage.
function farForwardFile(plugins: SavedPlugin[]): string {
  return JSON.stringify({
    format: 1,
    id: 'p_far_forward',
    title: 'Far forward',
    created: '2026-12-01T00:00:00Z',
    modified: '2026-12-01T00:00:00Z',
    app: '0.9.0',
    plugins,
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'b0', x: 20, y: 20 }],
    blocks: {
      b0: { name: 'logic.start', inside: { do: 'b1' } },
      b1: { name: 'turtle.forward', slots: { steps: FAR_STEPS } },
    },
  });
}

function endY(data: PlainValue): PlainValue {
  if (typeof data !== 'object' || data === null || !('to' in data)) return null;
  const to = data.to;
  if (typeof to !== 'object' || to === null || !('y' in to)) return null;
  return to.y ?? null;
}

function farForwardProject(turtleVersion: number): string {
  return farForwardFile([
    { name: 'logic', version: 1 },
    { name: 'turtle', version: turtleVersion },
  ]);
}

// Where the turtle stands, up and down, after the forward block.
async function turtleEndY(projectText: string): Promise<PlainValue> {
  const base = await startTestBase(PLUGINS);
  openProject(base, projectText);
  const result = await runHeadless(base.runParts, { seed: 1 });
  const moved = result.messages.find((message) => message.name === 'turtle.moved');
  return endY(moved?.data ?? null);
}

test('a project saved before the wrap setting keeps stopping at the edges', async () => {
  expect(await turtleEndY(farForwardProject(1))).toBe(FAR_STEPS);
});

test('a project saved with the wrap setting wraps at the edges', async () => {
  expect(await turtleEndY(farForwardProject(2))).toBe(WRAPPED_Y);
});

test('a brand-new project is saved with the current turtle version, so it opens again still wrapping', async () => {
  const base = await startTestBase(PLUGINS);
  openProject(base, farForwardFile([]));

  const saved = base.program.save();

  expect(base.program.read().settings).toEqual({});
  expect(saved).toContain('"name": "turtle",\n      "version": 2');
  expect(await turtleEndY(saved)).toBe(WRAPPED_Y);
});

test('a project from the old app wraps at the edges, as it did there', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['forward', {}], 0, 0, [0, 2, null]],
    [2, ['number', { value: FAR_STEPS }], 0, 0, [1]],
  ];
  const { project } = await openAsProject('far.tb', JSON.stringify(blocks));

  expect(await turtleEndY(JSON.stringify(project))).toBe(WRAPPED_Y);
});
