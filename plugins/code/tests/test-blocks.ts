import type { CatalogEntry } from '@rbs/kernel';
import type { BlockDefinition, SlotDefinitions } from '@rbs/plugin-api';
import { makePlugin } from '../../../base/kernel/tests/test-plugins';
import { codeShapesOf } from '../code-shapes';
import type { CodeShapes } from '../code-shapes';

// The code plugin may not import other plugins' blocks, so these stand in for the ones the tests
// use, with the real names, slots, defaults and mouths. Their runs do nothing.
const PALETTE = 'test';
const TEST: SlotDefinitions = { test: { type: 'yes-no', default: false } };
/** A slot that names an action, as logic's and music's blocks have. */
export const ACTION_NAME = {
  type: 'name',
  default: 'action',
  options: { kind: 'logic.action' },
} as const;
const CALL: SlotDefinitions = {
  name: ACTION_NAME,
  inputs: { type: 'anything', default: 0, many: { min: 0, max: 10, count: 0 } },
};
const BOX: SlotDefinitions = { name: { type: 'name', default: 'box' } };

function command(name: string, slots: SlotDefinitions = {}): BlockDefinition {
  return { name, palette: PALETTE, shape: 'command', slots };
}

function holder(
  name: string,
  slots: SlotDefinitions,
  mouths: [string, ...string[]],
): BlockDefinition {
  return { name, palette: PALETTE, shape: 'holder', slots, mouths, run: () => undefined };
}

function value(name: string, slots: SlotDefinitions, plain?: true): BlockDefinition {
  return { name, palette: PALETTE, shape: 'value', gives: 'number', slots, plain, run: () => 0 };
}

function twoSlots(type: 'number' | 'anything' | 'yes-no', start: number | boolean) {
  return { left: { type, default: start }, right: { type, default: start } };
}

const LOGIC: BlockDefinition[] = [
  {
    name: 'start',
    palette: PALETTE,
    shape: 'start',
    trigger: 'play',
    slots: { name: { type: 'text', default: '' } },
  },
  {
    name: 'action',
    palette: PALETTE,
    shape: 'start',
    trigger: 'call',
    slots: { name: ACTION_NAME },
  },
  command('do', CALL),
  value('calc', CALL),
  holder('repeat', { times: { type: 'number', default: 4 } }, ['do']),
  { name: 'forever', palette: PALETTE, shape: 'end', mouths: ['do'], run: () => undefined },
  holder('if', TEST, ['do']),
  holder('if-else', TEST, ['then', 'else']),
  holder('while', TEST, ['do']),
  command('wait', { seconds: { type: 'number', default: 1 } }),
  command('print', { value: { type: 'anything', default: 'hello' } }),
  command('comment', { text: { type: 'text', default: '' } }),
  command('change-by', { ...BOX, by: { type: 'fraction', default: 1 } }),
  value('get', BOX),
  value('number', { value: { type: 'number', default: 100 } }, true),
  value('plus', twoSlots('anything', 1)),
  value('minus', twoSlots('number', 0)),
  value('times', twoSlots('number', 0)),
  value('less', twoSlots('number', 0)),
  value('equal', twoSlots('anything', 0)),
  value('and', twoSlots('yes-no', false)),
  value('or', twoSlots('yes-no', false)),
  value('not', { value: { type: 'yes-no', default: false } }),
  value('random', { from: { type: 'number', default: 1 }, to: { type: 'number', default: 10 } }),
];

const TURTLE: BlockDefinition[] = [
  command('forward', { steps: { type: 'number', default: 100 } }),
  command('right', { degrees: { type: 'number', default: 90 } }),
  command('arc', {
    angle: { type: 'number', default: 90 },
    radius: { type: 'number', default: 100 },
  }),
  command('clear'),
  command('pen-up'),
  command('pen-down'),
  value('x', {}),
];

const MUSIC: BlockDefinition[] = [
  holder('note', { value: { type: 'music.note-value', default: '1/4' } }, ['do']),
  {
    name: 'note-count-inside',
    palette: PALETTE,
    shape: 'value',
    gives: 'number',
    mouths: ['do'],
    run: () => 0,
  },
  command('pitch', { pitch: { type: 'music.pitch', default: { name: 'sol', octave: 4 } } }),
];

const OWNERS: Record<string, BlockDefinition[]> = { logic: LOGIC, turtle: TURTLE, music: MUSIC };

/** Stand-in plugins that add the test blocks, to start the Code tool beside. */
export const TEST_PLUGINS: CatalogEntry[] = Object.entries(OWNERS).map(([name, blocks]) =>
  makePlugin(name, { contents: { blocks } }),
);

/** The code shapes of these blocks, by full name, as the Code tool makes them from `api.blocks`. */
export function shapesOf(definitions: ReadonlyMap<string, BlockDefinition>): CodeShapes {
  const list = [...definitions].map(([name, definition]) => ({ name, definition }));
  return codeShapesOf({ list: () => list });
}

/** The test blocks by full name, as `api.blocks.list()` gives them. */
export const TEST_BLOCKS = Object.entries(OWNERS).flatMap(([owner, blocks]) =>
  blocks.map((definition) => ({ name: `${owner}.${definition.name}`, definition })),
);

/** The code shapes of the test blocks. */
export function testShapes(): CodeShapes {
  return codeShapesOf({ list: () => TEST_BLOCKS });
}
