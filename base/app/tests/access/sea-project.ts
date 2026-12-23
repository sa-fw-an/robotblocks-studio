import type { Kernel } from '@rbs/kernel';
import { defineBlock } from '@rbs/plugin-api';
import type { PlainValue, PluginContents, Project, Value } from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '@rbs/program';
import type { Program } from '@rbs/program';
import { lookUpBlock, makeFindText } from '../../src/index';
import type { FindText, LanguageFiles } from '../../src/index';
import type { LookUp, Reading } from '../../src/access/block-words';
import baseEnglish from '../../text/en.json' with { type: 'json' };
import { startSea } from '../test-base';

function giveZero(): Value {
  return 0;
}

// A shell is kept as its kind, like `{ kind: 'conch' }`, and read out as "conch shell".
function shellToText(value: PlainValue): string {
  const kind = typeof value === 'object' && value !== null && 'kind' in value ? value.kind : '';
  return typeof kind === 'string' ? `${kind} shell` : 'shell';
}

// One block of each kind the keyboard and screen reader treat differently.
const SEA_BLOCKS: PluginContents = {
  blocks: [
    defineBlock({ name: 'start', palette: 'waves', shape: 'start', trigger: 'play' }),
    defineBlock({
      name: 'swim',
      palette: 'waves',
      shape: 'command',
      slots: { far: { type: 'number', default: 4 } },
    }),
    defineBlock({
      name: 'loop',
      palette: 'waves',
      shape: 'holder',
      slots: { times: { type: 'number', default: 2 } },
      mouths: ['do'],
      run: () => undefined,
    }),
    defineBlock({
      name: 'if-wet',
      palette: 'waves',
      shape: 'holder',
      slots: { test: { type: 'yes-no', default: true } },
      mouths: ['then', 'else'],
      run: () => undefined,
    }),
    defineBlock({
      name: 'depth',
      palette: 'waves',
      shape: 'value',
      gives: 'number',
      run: giveZero,
    }),
    defineBlock({
      name: 'count',
      palette: 'waves',
      shape: 'value',
      gives: 'number',
      mouths: ['do'],
      run: giveZero,
    }),
    defineBlock({
      name: 'collect',
      palette: 'waves',
      shape: 'command',
      slots: { shell: { type: 'sea.shell', default: { kind: 'conch' } } },
    }),
    defineBlock({
      name: 'pearl',
      palette: 'waves',
      shape: 'value',
      gives: 'sea.shell',
      run: giveZero,
    }),
  ],
  slotTypes: [
    { name: 'shell', holds: 'sea.shell', toText: shellToText, fromText: () => undefined },
  ],
  palettes: [{ name: 'waves', color: 'waves' }],
  colors: { waves: 'blue' },
};

const SEA_WORDS = {
  start: { label: 'start', help: '' },
  swim: { label: 'swim', help: '', slots: { far: 'how far' } },
  loop: { label: 'loop', help: '', slots: { times: 'times' } },
  'if-wet': {
    label: 'if wet',
    help: '',
    slots: { test: 'test' },
    mouths: { then: 'then', else: 'else' },
  },
  depth: { label: 'depth', help: '' },
  count: { label: 'count', help: '' },
  collect: { label: 'collect', help: '', slots: { shell: 'shell' } },
  pearl: { label: 'pearl', help: '' },
};

/** English words: the base's own text plus the sea plugin's. */
const ENGLISH: LanguageFiles = { ...baseEnglish, sea: SEA_WORDS };

// Three stacks, listed out of reading order: start { swim 4, loop 2 { swim depth } } at the top,
// swim 8 at the bottom, and if wet { swim 1 } else { swim 2 } between them.
export function makeSeaProject(): Project {
  const project = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });
  project.stacks = [
    { top: 's1', x: 0, y: 0 },
    { top: 'd1', x: 0, y: 300 },
    { top: 'w1', x: 0, y: 150 },
  ];
  project.blocks = {
    s1: { name: 'sea.start', inside: { do: 'a1' } },
    a1: { name: 'sea.swim', slots: { far: 4 }, next: 'l1' },
    l1: { name: 'sea.loop', slots: { times: 2 }, inside: { do: 'b1' } },
    b1: { name: 'sea.swim', slots: { far: { block: 'v1' } } },
    v1: { name: 'sea.depth' },
    d1: { name: 'sea.swim', slots: { far: 8 } },
    w1: { name: 'sea.if-wet', slots: { test: true }, inside: { then: 'c1', else: 'c2' } },
    c1: { name: 'sea.swim', slots: { far: 1 } },
    c2: { name: 'sea.swim', slots: { far: 2 } },
  };
  return project;
}

export type Sea = { kernel: Kernel; program: Program; findText: FindText; lookUp: LookUp };

export async function startSeaProject(
  project: Project = makeSeaProject(),
  language: LanguageFiles = {},
): Promise<Sea> {
  const kernel = await startSea(SEA_BLOCKS);
  const setup = {
    plugins: [{ name: 'sea', version: 1, upgrades: [] }],
    findBlock: (fullName: string) => kernel.registry.blocks.get(fullName),
    send: (name: string, data: PlainValue) => {
      kernel.messages.send(name, data);
    },
  };
  const findText = makeFindText(language, ENGLISH);
  const lookUp: LookUp = (fullName) => lookUpBlock(kernel.registry, findText, fullName);
  return { kernel, program: createProgram(setup, project), findText, lookUp };
}

export function readSea(sea: Sea): Reading {
  return {
    project: sea.program.read(),
    findText: sea.findText,
    lookUp: sea.lookUp,
    findSlotType: (fullName) => sea.kernel.registry.slotTypes.get(fullName),
  };
}
