import { expect, test } from 'vitest';
import { readExampleFile, readExampleList, runExample } from './example-base';
import type { ExampleRun } from './example-base';

// Examples with a block that fails in a headless run, and why.
const KNOWN_GAPS: Record<string, string[]> = {
  // It needs a key press and a typed answer; a headless run reads key code 0 and the answer 0.
  '5-limit-lattice.json': ['logic.to-letter', 'music.hertz'],
  // It reads a box whose name a click works out, and a headless run has no clicks.
  'rhythm-circle.json': ['logic.get'],
};
// Examples that play only when someone clicks a turtle, presses the mouse or types an answer; a headless run never does.
const NEEDS_SOMEONE = new Set([
  '5-edo-using-ensemble-blocks.json',
  'abacus-prototype.json',
  'drum-machine.json',
  'hyperscore-tonal.json',
  'morse-code-rhythms.json',
  'mouse-trap.json',
  'musical-dimensions.json',
  'silly-canons.json',
  'tonality-square.json',
  'typing-game.json',
  'virtual-whiteboard.json',
]);
// The biggest examples, like Animated circles, take about 11 s on a quiet computer and several times that
// on a busy one, so the first test to run each example gets room to finish.
const RUN_TIMEOUT = 120_000;
// Make block counts too: the demo makes its notes while it runs.
const NOTE_BLOCKS = [
  'music.note',
  'music.rhythm',
  'music.simple-tuplet',
  'program-blocks.make-block',
];
const DRAWING_BLOCKS = [
  'turtle.forward',
  'turtle.back',
  'turtle.arc',
  'turtle.set-xy',
  'turtle.bezier',
];

const examples = readExampleList();
const runs = new Map<string, Promise<ExampleRun>>();

// Each example runs once; its tests share the run.
function runOnce(file: string): Promise<ExampleRun> {
  const run = runs.get(file) ?? runExample(readExampleFile(file));
  runs.set(file, run);
  return run;
}

type ProjectBlock = {
  name: string;
  slots?: Record<string, unknown>;
  next?: string;
  inside?: Record<string, string>;
};

function pluggedIds(block: ProjectBlock): string[] {
  return Object.values(block.slots ?? {}).flatMap((value) => {
    const values: unknown[] = Array.isArray(value) ? value : [value];
    return values.flatMap((item) => {
      const isPlugged = typeof item === 'object' && item !== null && 'block' in item;
      return isPlugged && typeof item.block === 'string' ? [item.block] : [];
    });
  });
}

// Blocks that call an action by the name in this slot: `do`, and music's beat hooks.
const ACTION_SLOTS: Record<string, string> = {
  'logic.do': 'name',
  'music.on-every-beat': 'action',
  'music.on-every-note': 'action',
  'music.on-strong-beat': 'action',
  'music.on-weak-beat': 'action',
};

// The actions a block may call: the one it names, or any action when its name is worked out while running.
function actionsCalledBy(block: ProjectBlock, actionTops: Map<string, string>): string[] {
  const slot = ACTION_SLOTS[block.name];
  if (slot === undefined) return [];
  const name = block.slots?.[slot];
  if (typeof name === 'object' && name !== null) return [...actionTops.values()];
  const called = actionTops.get(String(name));
  return called === undefined ? [] : [called];
}

const BROADCASTS = ['logic.broadcast', 'logic.broadcast-and-wait'];

// The 'when I receive' stacks a broadcast starts: those of its name, or all when its name is worked out while running.
function receiversOf(block: ProjectBlock, receiverTops: Map<string, string[]>): string[] {
  if (!BROADCASTS.includes(block.name)) return [];
  const name = block.slots?.name;
  if (typeof name === 'object' && name !== null) return [...receiverTops.values()].flat();
  return receiverTops.get(String(name)) ?? [];
}

// The names the project broadcasts, with '' for a name worked out while running.
function broadcastNames(blocks: Record<string, ProjectBlock>): Set<string> {
  const names = Object.values(blocks)
    .filter((block) => BROADCASTS.includes(block.name))
    .map((block) => (typeof block.slots?.name === 'string' ? block.slots.name : ''));
  return new Set(names);
}

// The action a listen runs, when the project broadcasts its event, or any name.
function listenedActions(
  block: ProjectBlock,
  actionTops: Map<string, string>,
  broadcasts: Set<string>,
): string[] {
  if (block.name !== 'logic.listen') return [];
  const event = block.slots?.event;
  const isHeard = broadcasts.has('') || typeof event !== 'string' || broadcasts.has(event);
  const action = actionTops.get(String(block.slots?.action));
  return isHeard && action !== undefined ? [action] : [];
}

function topsByName(
  blocks: Record<string, ProjectBlock>,
  startName: string,
): Map<string, string[]> {
  const tops = new Map<string, string[]>();
  for (const [id, block] of Object.entries(blocks)) {
    if (block.name !== startName) continue;
    const name = String(block.slots?.name);
    tops.set(name, [...(tops.get(name) ?? []), id]);
  }
  return tops;
}

// The blocks Play reaches: each start stack, the actions they call, and what their broadcasts start.
function namesPlayReaches(fileText: string): Set<string> {
  // A checked boundary: example files are files we write in this shape.
  const blocks = (JSON.parse(fileText) as { blocks: Record<string, ProjectBlock> }).blocks;
  const actionTops = new Map<string, string>();
  for (const [name, ids] of topsByName(blocks, 'logic.action')) actionTops.set(name, ids[0] ?? '');
  const receiverTops = topsByName(blocks, 'logic.when-i-receive');
  const broadcasts = broadcastNames(blocks);
  const waiting = Object.keys(blocks).filter((id) => blocks[id]?.name === 'logic.start');
  const seen = new Set<string>();
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    const block = blocks[id];
    if (block === undefined || seen.has(id)) continue;
    seen.add(id);
    const below = block.next === undefined ? [] : [block.next];
    waiting.push(...Object.values(block.inside ?? {}), ...pluggedIds(block), ...below);
    waiting.push(...actionsCalledBy(block, actionTops), ...receiversOf(block, receiverTops));
    waiting.push(...listenedActions(block, actionTops, broadcasts));
  }
  return new Set([...seen].map((id) => blocks[id]?.name ?? ''));
}

test.each(examples)(
  '$title opens with nothing to repair',
  { timeout: RUN_TIMEOUT },
  async ({ file }) => {
    const { problems } = await runOnce(file);

    expect(problems).toEqual([]);
  },
);

test.each(examples)(
  '$title fails no block, apart from its known gaps',
  { timeout: RUN_TIMEOUT },
  async ({ file }) => {
    const { failures } = await runOnce(file);

    const unexpected = failures.filter(
      (failure) => !(KNOWN_GAPS[file] ?? []).includes(failure.blockName),
    );
    expect(unexpected).toEqual([]);
  },
);

// A known gap stops a thread early, so those examples are left out here.
const fullyPlayable = examples.filter(
  (example) =>
    example.unsupported.length === 0 &&
    KNOWN_GAPS[example.file] === undefined &&
    !NEEDS_SOMEONE.has(example.file),
);

test.each(fullyPlayable)('$title plays notes when Play reaches a note', async ({ file }) => {
  const reached = namesPlayReaches(readExampleFile(file));
  const run = await runOnce(file);

  expect(run.noteCount > 0).toBe(NOTE_BLOCKS.some((name) => reached.has(name)));
});

// A turtle that lifts its pen may move without drawing, so only a pen that stays down must draw.
test.each(fullyPlayable)(
  '$title draws when Play reaches a move with the pen down',
  async ({ file }) => {
    const reached = namesPlayReaches(readExampleFile(file));
    const run = await runOnce(file);

    const hasMoves = DRAWING_BLOCKS.some((name) => reached.has(name));
    if (hasMoves && !reached.has('turtle.pen-up')) expect(run.drawingCount).toBeGreaterThan(0);
    if (!hasMoves) expect(run.drawingCount).toBe(0);
  },
);

// They dress a turtle that never moves in a picture, so the turtle must be there from Play on.
test.each([
  ['coin-flip.json', ['turtle.b7']],
  ['old-macdonald-had-a-farm.json', ['turtle.b0']],
  ['zelda.json', ['turtle.b0', 'turtle.b29']],
])("%s shows each start stack's turtle as Play starts", async (file, turtles) => {
  const run = await runOnce(file);

  expect(run.turtlesAtStart).toEqual(turtles);
});
