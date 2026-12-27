import { expect, test } from 'vitest';
import { readExampleFile, readExampleList, runExample } from './example-base';
import type { ExampleRun, ListedExample } from './example-base';
import { runMusicText } from './music-base';

// Examples with a block that fails in a headless run, and why.
const KNOWN_GAPS: Record<string, string[]> = {
  // It needs a typed answer; a headless run reads the answer 0, which is too small for hertz.
  '5-limit-lattice.json': ['music.hertz'],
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
// The biggest examples, like Animated circles, are slow, so each example gets room to finish.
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

// This one doubles its lines as it goes: after 4 seconds it has drawn about 180,000, and 20 seconds take a long time to work out.
const SHORT_RUNS: Record<string, number> = { 'turtle-fractal-dragon-curve.json': 4 };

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

// The dance stacks a drum or a note starts.
function dancesStartedBy(block: ProjectBlock, blocks: Record<string, ProjectBlock>): string[] {
  const starts: Record<string, string> = {
    'drums.play-drum': 'dance.when-drum-plays',
    'music.pitch': 'dance.when-note-plays',
  };
  return Object.keys(blocks).filter((id) => blocks[id]?.name === starts[block.name]);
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

// The blocks Play reaches: each start stack, the actions they call, and what their broadcasts, drums and notes start.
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
    waiting.push(...dancesStartedBy(block, blocks));
  }
  return new Set([...seen].map((id) => blocks[id]?.name ?? ''));
}

// A known gap stops a thread early, so what those examples play and draw is not checked.
function isFullyPlayable({ file, unsupported }: ListedExample): boolean {
  return unsupported.length === 0 && KNOWN_GAPS[file] === undefined && !NEEDS_SOMEONE.has(file);
}

// A turtle that lifts its pen may move without drawing, so only a pen that stays down must draw.
function expectNotesAndDrawings(run: ExampleRun, reached: Set<string>): void {
  expect(run.noteCount > 0, 'plays notes').toBe(NOTE_BLOCKS.some((name) => reached.has(name)));
  const hasMoves = DRAWING_BLOCKS.some((name) => reached.has(name));
  if (!hasMoves) expect(run.drawingCount, 'draws nothing').toBe(0);
  else if (!reached.has('turtle.pen-up')) expect(run.drawingCount, 'draws').toBeGreaterThan(0);
}

test.each(readExampleList())(
  '$title opens with nothing to repair, fails no block, and plays and draws what Play reaches',
  { timeout: RUN_TIMEOUT },
  async (example) => {
    const text = readExampleFile(example.file);
    const run = await runExample(text, SHORT_RUNS[example.file]);
    const gaps = KNOWN_GAPS[example.file] ?? [];

    expect(run.problems).toEqual([]);
    expect(run.failures.filter(({ blockName }) => !gaps.includes(blockName))).toEqual([]);
    if (isFullyPlayable(example)) expectNotesAndDrawings(run, namesPlayReaches(text));
  },
);

// They dress a turtle that never moves in a picture, so the turtle must be there from Play on.
test.each([
  ['coin-flip.json', ['turtle.b7']],
  ['old-macdonald-had-a-farm.json', ['turtle.b0']],
  ['zelda.json', ['turtle.b0', 'turtle.b29']],
])("%s shows each start stack's turtle as Play starts", async (file, turtles) => {
  const run = await runExample(readExampleFile(file));

  expect(run.turtlesAtStart).toEqual(turtles);
});

test('both spelling systems for scale degrees play the same scales', async () => {
  const text = readExampleFile('2-spelling-systems-for-scale-degree.json');
  const { notes } = (await runMusicText(text)).bookings;
  const hertzOf = (thread: number) =>
    notes.flatMap(({ channel, hz }) => (channel.startsWith(`${String(thread)}/`) ? [hz] : []));

  expect(hertzOf(1)).toHaveLength(89);
  expect(hertzOf(2)).toEqual(hertzOf(1));
});
