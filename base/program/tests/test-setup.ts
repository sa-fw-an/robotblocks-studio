import { defineBlock } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  MayPause,
  PlainValue,
  Project,
  ProjectAsset,
  ProjectBlock,
  Stack,
  Value,
} from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '../src/index';
import type { InstalledPlugin, PasteSetup, Program, ProgramSetup } from '../src/index';

function* doNothing(): MayPause<void> {
  yield* [];
}

function* giveZero(): MayPause<Value> {
  yield* [];
  return 0;
}

export const TEST_BLOCKS: Record<string, BlockDefinition> = {
  'logic.start': defineBlock({ name: 'start', palette: 'logic', shape: 'start', trigger: 'play' }),
  'logic.repeat': defineBlock({
    name: 'repeat',
    palette: 'logic',
    shape: 'holder',
    mouths: ['do'],
    slots: { times: { type: 'number', default: 4 } },
    run: doNothing,
  }),
  'logic.print': defineBlock({
    name: 'print',
    palette: 'logic',
    shape: 'command',
    slots: { words: { type: 'text', default: 'hello' } },
  }),
  'logic.random': defineBlock({
    name: 'random',
    palette: 'logic',
    shape: 'value',
    gives: 'number',
    slots: { from: { type: 'number', default: 1 }, to: { type: 'number', default: 10 } },
    run: giveZero,
  }),
  'logic.sum': defineBlock({
    name: 'sum',
    palette: 'logic',
    shape: 'value',
    gives: 'number',
    slots: { items: { type: 'number', default: 0, many: { min: 2, max: 16, count: 2 } } },
    run: giveZero,
  }),
  'logic.number': defineBlock({
    name: 'number',
    palette: 'logic',
    shape: 'value',
    gives: 'number',
    plain: true,
    slots: { value: { type: 'number', default: 0 } },
    run: giveZero,
  }),
  'logic.stop': defineBlock({ name: 'stop', palette: 'logic', shape: 'end', run: doNothing }),
};

export const BELL: ProjectAsset = {
  id: 'a1',
  name: 'bell.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'bell-hash',
  file: 'assets/a1.wav',
};

const LOGIC_PLUGIN: InstalledPlugin = { name: 'logic', version: 1, upgrades: [] };

export type SentMessage = { name: string; data: PlainValue };

export function makeSetup(plugins: InstalledPlugin[] = [LOGIC_PLUGIN]): {
  setup: ProgramSetup;
  sent: SentMessage[];
} {
  const sent: SentMessage[] = [];
  const setup: ProgramSetup = {
    plugins,
    findBlock: (fullName) => TEST_BLOCKS[fullName],
    send: (name, data) => sent.push({ name, data }),
  };
  return { setup, sent };
}

export function makeProject(blocks: Record<string, ProjectBlock>, stacks: Stack[]): Project {
  const empty = makeEmptyProject({
    id: 'p_test',
    title: 'Test',
    now: '2026-09-30T10:00:00Z',
    appVersion: '0.1.0',
  });
  return { ...empty, plugins: [{ name: 'logic', version: 1 }], blocks, stacks };
}

// start → repeat 4 { print "hi" }, as most tests need a small real stack.
export function makeSmallProgram(): { program: Program; sent: SentMessage[] } {
  const { setup, sent } = makeSetup();
  const project = makeProject(
    {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b3' } },
      b3: { name: 'logic.print', slots: { words: 'hi' } },
    },
    [{ top: 'b1', x: 10, y: 20 }],
  );
  return { program: createProgram(setup, project), sent };
}

// What a paste or a merge needs from the App. New ids are n1, n2, … so tests can name the new blocks.
export function makePasteSetup(storedAssetHashes: string[] = []): PasteSetup {
  let count = 0;
  return {
    label: 'Paste',
    at: { x: 500, y: 300 },
    makeId: () => {
      count += 1;
      return `n${String(count)}`;
    },
    storedAssetHashes: new Set(storedAssetHashes),
  };
}
