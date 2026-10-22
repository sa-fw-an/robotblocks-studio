import type { Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';

/** One block of a test project: its full name, slot values, Value blocks plugged into slots, and the blocks in its `do` mouth. */
export type TestBlock = {
  name: string;
  slots: Record<string, ProjectSlotValue>;
  plugs: Record<string, TestBlock>;
  inside: TestBlock[];
};

/** A block, written short, like `block('music.dot', { dots: 1 }, [noteOf('1/4')])`. */
export function block(
  name: string,
  slots: Record<string, ProjectSlotValue> = {},
  inside: TestBlock[] = [],
): TestBlock {
  return { name, slots, plugs: {}, inside };
}

/** The same block with a Value block plugged into one of its slots. */
export function withPlug(made: TestBlock, slot: string, plugged: TestBlock): TestBlock {
  return { ...made, plugs: { ...made.plugs, [slot]: plugged } };
}

/** A `logic.print` that prints what this Value block gives. */
export function printOf(valueBlock: string): TestBlock {
  return withPlug(block('logic.print'), 'value', block(valueBlock));
}

/** A note of this value with one pitch inside, sol 4 unless another is named. */
export function noteOf(value: ProjectSlotValue, pitchName = 'sol', octave = 4): TestBlock {
  return block('music.note', { value }, [
    block('music.pitch', { pitch: { name: pitchName, octave } }),
  ]);
}

/** The same block written `count` times, one after another. */
export function times(count: number, made: TestBlock): TestBlock[] {
  return Array.from({ length: count }, () => made);
}

// Gives each block a short id and keeps it in `blocks`, the way a project file holds blocks (05 §3.1).
function makeBlockList(blocks: Record<string, ProjectBlock>) {
  function addOne(made: TestBlock): string {
    const id = `b${String(Object.keys(blocks).length)}`;
    const saved: ProjectBlock = { name: made.name, slots: { ...made.slots } };
    blocks[id] = saved;
    for (const [slot, plugged] of Object.entries(made.plugs)) {
      saved.slots = { ...saved.slots, [slot]: { block: addOne(plugged) } };
    }
    const firstInside = addChain(made.inside);
    if (firstInside !== undefined) saved.inside = { do: firstInside };
    return id;
  }
  function addChain(chain: TestBlock[]): string | undefined {
    const ids = chain.map(addOne);
    ids.forEach((id, index) => {
      const next = ids[index + 1];
      const saved = blocks[id];
      if (next !== undefined && saved !== undefined) saved.next = next;
    });
    return ids[0];
  }
  return addOne;
}

/** Project file text with one `logic.start` stack for each list of blocks, all starting on Play, and a `logic.action` stack for each named action. */
export function projectText(
  stacks: TestBlock[][],
  actions: Record<string, TestBlock[]> = {},
): string {
  const blocks: Record<string, ProjectBlock> = {};
  const addOne = makeBlockList(blocks);
  const tops = [
    ...stacks.map((chain, index) =>
      addOne(block('logic.start', { name: `voice ${String(index + 1)}` }, chain)),
    ),
    ...Object.entries(actions).map(([name, chain]) =>
      addOne(block('logic.action', { name }, chain)),
    ),
  ];
  const project: Project = {
    format: 1,
    id: 'p_rhythmtest',
    title: 'Rhythm test',
    created: '2026-10-22T00:00:00Z',
    modified: '2026-10-22T00:00:00Z',
    app: '0.1.0',
    plugins: [
      { name: 'logic', version: 1 },
      { name: 'music', version: 1 },
    ],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top, index) => ({ top, x: 20 + index * 300, y: 20 })),
    blocks,
  };
  return JSON.stringify(project);
}
