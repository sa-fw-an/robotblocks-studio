import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { Kernel } from '@rbs/kernel';
import { PLUGIN_API_VERSION, defineBlock } from '@rbs/plugin-api';
import type {
  BlockId,
  EditStep,
  PlainValue,
  PluginContents,
  Project,
  ProjectBlock,
  Stack,
  Value,
} from '@rbs/plugin-api';
import { createProgram } from '@rbs/program';
import type { Program, ProgramSetup } from '@rbs/program';
import { connectProgram } from '../src/index';
import type { ProjectSource } from '../src/index';

function giveZero(): Value {
  return 0;
}

function giveNo(): boolean {
  return false;
}

const NUMBER_SLOT = { type: 'number', default: 0 } as const;

// One block of every shape, with slots of several types and one "belongs inside" hint.
const TOY_BLOCKS = [
  defineBlock({
    name: 'start',
    palette: 'moves',
    shape: 'start',
    trigger: 'play',
    slots: { name: { type: 'text', default: '', optional: true } },
  }),
  defineBlock({
    name: 'action',
    palette: 'moves',
    shape: 'start',
    trigger: 'call',
    slots: { name: { type: 'text', default: 'jump' } },
  }),
  defineBlock({ name: 'step', palette: 'moves', shape: 'command', slots: { far: NUMBER_SLOT } }),
  defineBlock({
    name: 'say',
    palette: 'moves',
    shape: 'command',
    slots: { words: { type: 'text', default: 'hi' } },
  }),
  defineBlock({
    name: 'repeat',
    palette: 'moves',
    shape: 'holder',
    mouths: ['do'],
    slots: { times: { type: 'number', default: 4 } },
    run: () => undefined,
    example: {
      name: 'toy.repeat',
      slots: { times: 3 },
      inside: { do: [{ name: 'toy.step', slots: { far: 5 } }, { name: 'toy.say' }] },
    },
  }),
  defineBlock({
    name: 'if-else',
    palette: 'moves',
    shape: 'holder',
    mouths: ['then', 'else'],
    slots: { test: { type: 'yes-no', default: false } },
    run: () => undefined,
  }),
  defineBlock({ name: 'stop', palette: 'moves', shape: 'end', run: () => undefined }),
  defineBlock({
    name: 'forever',
    palette: 'moves',
    shape: 'end',
    mouths: ['do'],
    run: () => undefined,
  }),
  defineBlock({
    name: 'tag',
    palette: 'moves',
    shape: 'command',
    belongsInside: ['toy.repeat'],
  }),
  defineBlock({
    name: 'plus',
    palette: 'sums',
    shape: 'value',
    gives: 'number',
    slots: { left: NUMBER_SLOT, right: NUMBER_SLOT },
    run: giveZero,
  }),
  defineBlock({ name: 'word', palette: 'sums', shape: 'value', gives: 'text', run: giveZero }),
  defineBlock({
    name: 'both',
    palette: 'sums',
    shape: 'yes-no',
    slots: { left: { type: 'yes-no', default: false }, right: { type: 'yes-no', default: false } },
    run: giveNo,
  }),
  defineBlock({
    name: 'sum',
    palette: 'sums',
    shape: 'value',
    gives: 'number',
    slots: { items: { type: 'number', default: 0, many: { min: 2, max: 4, count: 2 } } },
    run: giveZero,
  }),
  defineBlock({
    name: 'count-inside',
    palette: 'sums',
    shape: 'value',
    gives: 'number',
    mouths: ['do'],
    run: giveZero,
  }),
  defineBlock({
    name: 'picture',
    palette: 'sums',
    shape: 'value',
    gives: 'text',
    slots: { file: { type: 'file', default: '', options: { kind: 'image' } } },
    run: giveZero,
  }),
  defineBlock({
    name: 'play-file',
    palette: 'moves',
    shape: 'command',
    slots: { file: { type: 'file', default: '', options: { kind: 'audio' } } },
  }),
  defineBlock({
    name: 'load',
    palette: 'moves',
    shape: 'command',
    slots: { file: { type: 'file', default: { asset: '' } } },
  }),
  defineBlock({
    name: 'number',
    palette: 'sums',
    shape: 'value',
    gives: 'number',
    plain: true,
    slots: { value: NUMBER_SLOT },
    run: giveZero,
  }),
];

function isHushed(project: Project, block: BlockId): boolean {
  return project.pluginData.toy === block;
}

// A block menu item that ticks on and off, kept as the toy plugin's data.
const HUSH_ITEM = {
  name: 'hush',
  block: 'toy.start',
  label: 'toy.hush',
  isTicked: isHushed,
  act: (project: Project, block: BlockId): EditStep => ({
    label: 'toy.hush',
    source: 'user',
    changes: [
      {
        kind: 'setPluginData',
        plugin: 'toy',
        before: project.pluginData.toy,
        after: isHushed(project, block) ? undefined : block,
      },
    ],
    focus: [block],
  }),
};

const TOY_CONTENTS: PluginContents = {
  blocks: TOY_BLOCKS,
  palettes: [
    { name: 'moves', color: 'moves' },
    { name: 'sums', color: 'sums' },
  ],
  colors: { moves: 'orange', sums: 'pink' },
  blockMenuItems: [HUSH_ITEM],
  // A ready "say jump" for each action, by its name.
  projectTemplates: (project) =>
    Object.values(project.blocks)
      .filter((block) => block.name === 'toy.action')
      .map((block) => ({ name: 'toy.say', slots: { words: block.slots?.name ?? 'jump' } })),
  // A template right after its top block, repeat.
  templates: [
    {
      name: 'repeat-step',
      palette: 'moves',
      block: { name: 'toy.repeat', slots: { times: 2 }, inside: { do: [{ name: 'toy.step' }] } },
    },
  ],
};

export const TOY_TEXT = {
  toy: {
    title: 'Toys',
    hush: 'Hush',
    palettes: { moves: 'Moves', sums: 'Sums' },
    templates: { 'repeat-step': 'repeat a step' },
    errors: { tooFar: 'That is too far.' },
    start: { label: 'start', slots: { name: 'name' }, help: 'Starts on Play.' },
    step: { label: 'step', slots: { far: 'far' }, help: 'Steps forward.' },
    say: { label: 'say', slots: { words: 'words' }, help: 'Says words.' },
    repeat: {
      label: 'repeat',
      slots: { times: 'times' },
      help: 'Repeats.',
      searchWords: 'loop, again',
    },
    'if-else': { label: 'if', mouths: { then: 'then', else: 'else' }, help: 'Chooses.' },
    stop: { label: 'stop', help: 'Stops.' },
    forever: { label: 'forever', help: 'Forever.' },
    tag: { label: 'tag', help: 'Works best inside repeat.' },
    plus: {
      label: '+',
      slots: { left: 'left', right: 'right' },
      help: 'Adds.',
      searchWords: 'add, play',
    },
    word: { label: 'word', help: 'A word.' },
    both: { label: 'and', slots: { left: 'left', right: 'right' }, help: 'Both.' },
    sum: { label: 'sum', slots: { items: 'items' }, help: 'Adds them all.' },
    'count-inside': { label: 'count', help: 'Counts the blocks inside.' },
    number: { label: 'number', slots: { value: 'value' }, help: 'A number.' },
    picture: { label: 'picture', slots: { file: 'file' }, help: 'A picture.' },
    'play-file': { label: 'play', slots: { file: 'file' }, help: 'Plays a sound file.' },
    load: { label: 'load', slots: { file: 'file' }, help: 'Loads a data file.' },
  },
};

export function startToys(): Promise<Kernel> {
  const info = {
    name: 'toy',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: 'toy.title',
    description: 'toy.description',
    needs: [],
  };
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(TOY_CONTENTS) }],
    chosen: ['toy'],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
}

/** A hand-built project: the blocks, and each stack's top and position, in stack order. */
export function makeToyProject(blocks: Record<BlockId, ProjectBlock>, stacks: Stack[]): Project {
  return {
    format: 1,
    id: 'toys',
    title: '',
    created: '',
    modified: '',
    app: '0.1.0',
    plugins: [{ name: 'toy', version: 1 }],
    settings: {},
    pluginData: {},
    assets: [],
    stacks,
    blocks,
  };
}

export type ToyWorld = {
  kernel: Kernel;
  program: Program;
  source: ProjectSource;
  setup: ProgramSetup;
};

export async function makeToyWorld(project: Project): Promise<ToyWorld> {
  const kernel = await startToys();
  const setup = {
    plugins: [{ name: 'toy', version: 1, upgrades: [] }],
    findBlock: (fullName: string) => kernel.registry.blocks.get(fullName),
    send: (name: string, data: PlainValue) => {
      kernel.messages.send(name, data);
    },
  };
  const program = createProgram(setup, project);
  return { kernel, program, source: connectProgram(program, kernel.messages), setup };
}
