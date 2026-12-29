import type { BlockSpec, PluginSpec } from '../../ai/block-specs.ts';
import type { JsonValue } from '../../json.ts';
import { blockSpecsOf } from '../../ai/block-specs.ts';

function spec(name: string, label: string, parts: Partial<BlockSpec> = {}): BlockSpec {
  return {
    name,
    palette: 'Test',
    label,
    shape: 'command',
    trigger: '',
    slots: [],
    mouths: [],
    help: '',
    searchWords: '',
    inside: '',
    code: '',
    ...parts,
  };
}

const DO_MOUTH = [{ name: 'do', label: 'do' }];

const BLOCKS = [
  spec('logic.start', 'start', { shape: 'start', trigger: 'play', mouths: DO_MOUTH }),
  spec('logic.action', 'action', {
    shape: 'start',
    trigger: 'call',
    slots: [{ name: 'name', label: 'name' }],
    mouths: DO_MOUTH,
  }),
  spec('logic.do', 'do', { slots: [{ name: 'name', label: 'name' }] }),
  spec('logic.repeat', 'repeat', {
    shape: 'holder',
    slots: [{ name: 'times', label: 'times' }],
    mouths: DO_MOUTH,
  }),
  spec('logic.if-else', 'if', {
    shape: 'holder',
    slots: [{ name: 'test', label: 'test' }],
    mouths: [
      { name: 'then', label: 'then' },
      { name: 'else', label: 'else' },
    ],
  }),
  spec('logic.plus', 'plus', { shape: 'value' }),
  spec('music.note', 'note', {
    shape: 'holder',
    slots: [{ name: 'value', label: 'value' }],
    mouths: DO_MOUTH,
  }),
  spec('music.pitch', 'pitch', { slots: [{ name: 'pitch', label: 'pitch' }] }),
  spec('music.rest', 'rest'),
  spec('music.set-tempo', 'set tempo', {
    slots: [
      { name: 'bpm', label: 'beats per minute' },
      { name: 'beat-value', label: 'beat value' },
    ],
  }),
  spec('turtle.forward', 'forward', {
    slots: [{ name: 'steps', label: 'steps' }],
    help: 'Moves the turtle forward.',
    searchWords: 'go, walk',
    code: 'forward(steps)',
  }),
];

/** A few blocks like the app's, in one plugin, as the app sends them. */
export const TEST_PLUGINS: PluginSpec[] = [
  { name: 'test', title: 'Test', description: 'Blocks for tests.', blocks: BLOCKS },
];

/** The same blocks by name, for tests that read or check a project. */
export const TEST_SPECS = blockSpecsOf(TEST_PLUGINS);

/** A project file with the given blocks, each stack from its top id. */
export function projectWith(tops: readonly string[], blocks: Record<string, JsonValue>): JsonValue {
  return { stacks: tops.map((top) => ({ top, x: 0, y: 0 })), blocks };
}

/** A start stack holding a quarter note on the pitch given, like sol 4. */
export function startWithNote(name: string, octave: number): JsonValue {
  return projectWith(['s'], {
    s: { name: 'logic.start', inside: { do: 'n' } },
    n: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p' } },
    p: { name: 'music.pitch', slots: { pitch: { name, octave } } },
  });
}

/** More blocks than the server reads. */
export const HUGE_PROJECT = projectWith(
  ['b0'],
  Object.fromEntries(
    Array.from({ length: 5_001 }, (_item, index) => [`b${index}`, { name: 'music.rest' }]),
  ),
);
