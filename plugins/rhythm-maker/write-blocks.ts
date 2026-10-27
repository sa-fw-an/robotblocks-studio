import { fractionToText, subtractFractions } from '@rbs/plugin-api';
import type {
  BlockId,
  Change,
  EditStep,
  Fraction,
  Position,
  Project,
  ProjectBlock,
} from '@rbs/plugin-api';
import { cellStarts } from './rulers';
import type { Ruler, RulerCell } from './rulers';

// Ids only need to be new inside this project (05 §3.1). Numbered ids keep the golden files the same each time.
const ID_START = 'rm';
// In workspace units: the first action goes right of the tool block, and each drum's action right of the one before.
const GAP_BESIDE_TOOL = 360;
const GAP_BETWEEN_ACTIONS = 240;
const CORNER = { x: 40, y: 40 };

/** The words a save needs: the rhythm action's name, and the drum action's name with `{drum}` in it. */
export type SaveWords = { rhythm: string; drumAction: string };

/** Collects the changes of one edit step, the ids and action names it used, and the actions it made. */
type Writer = {
  project: Project;
  changes: Change[];
  lastNumber: number;
  names: Set<string>;
  actions: BlockId[];
};

/** Pieces in a row with the same length and the same rest: v3 writes them as one block. */
type Run = { count: number; value: Fraction; isRest: boolean };

function makeWriter(project: Project): Writer {
  const names = new Set<string>();
  for (const block of Object.values(project.blocks)) {
    const name = block.slots?.name;
    if (block.name === 'logic.action' && typeof name === 'string') names.add(name.toLowerCase());
  }
  return { project, changes: [], lastNumber: 0, names, actions: [] };
}

function add(writer: Writer, block: ProjectBlock): BlockId {
  writer.lastNumber += 1;
  while (writer.project.blocks[`${ID_START}${writer.lastNumber}`] !== undefined) {
    writer.lastNumber += 1;
  }
  const id = `${ID_START}${writer.lastNumber}`;
  writer.changes.push({ kind: 'addBlock', id, block });
  return id;
}

// Built from the last block up, so each block knows the id of the block under it.
function addChain(writer: Writer, blocks: ProjectBlock[]): BlockId | undefined {
  let below: BlockId | undefined;
  for (const block of blocks.toReversed()) {
    below = add(writer, below === undefined ? block : { ...block, next: below });
  }
  return below;
}

// v3 adds a number to a taken name, like "rhythm1", so each call finds one action.
function freeName(writer: Writer, wanted: string): string {
  let name = wanted;
  for (let number = 1; writer.names.has(name.toLowerCase()); number++) name = `${wanted}${number}`;
  writer.names.add(name.toLowerCase());
  return name;
}

function addAction(writer: Writer, name: string, inside: ProjectBlock[], at: Position): void {
  const first = addChain(writer, inside);
  const action: ProjectBlock = { name: 'logic.action', slots: { name: freeName(writer, name) } };
  const top = add(writer, first === undefined ? action : { ...action, inside: { do: first } });
  const index = writer.project.stacks.length + writer.actions.length;
  writer.changes.push({ kind: 'addStack', index, stack: { top, ...at } });
  writer.actions.push(top);
}

function finish(writer: Writer, label: string): EditStep {
  return { label, source: 'tool', changes: writer.changes, focus: writer.actions };
}

function isSameRun(run: Run, cell: RulerCell): boolean {
  const { value } = cell;
  return (
    run.isRest === cell.isRest && run.value.top === value.top && run.value.bottom === value.bottom
  );
}

/** Groups pieces in a row that have the same length and the same rest, as v3 counts them into one block. */
export function runsOf(cells: readonly RulerCell[]): Run[] {
  const runs: Run[] = [];
  for (const cell of cells) {
    const last = runs.at(-1);
    if (last !== undefined && isSameRun(last, cell)) last.count += 1;
    else runs.push({ count: 1, value: cell.value, isRest: cell.isRest });
  }
  return runs;
}

/** Every place any ruler splits, merged into one list of lengths (v3's merged rulers). Rests are not kept, as in v3. */
export function mergedValues(rulers: readonly Ruler[]): Fraction[] {
  const places = new Map<string, Fraction>();
  for (const ruler of rulers) {
    for (const start of cellStarts(ruler)) places.set(fractionToText(start), start);
  }
  const sorted = [...places.values()].toSorted(
    (first, second) => first.top * second.bottom - second.top * first.bottom,
  );
  return sorted.slice(1).map((place, index) => subtractFractions(place, sorted[index] ?? place));
}

/** Where the saved actions go: to the right of the tool block's stack, or near the corner without one. */
export function placeFor(project: Project, toolBlock: BlockId | undefined): Position {
  const toolStack = project.stacks.find((stack) => stack.top === toolBlock);
  if (toolStack === undefined) return { ...CORNER };
  return { x: toolStack.x + GAP_BESIDE_TOOL, y: toolStack.y };
}

/** The one edit step "Save rhythms" applies: an action of rhythm blocks, merged from every ruler (v3's save). */
export function makeRhythmsStep(
  project: Project,
  rulers: readonly Ruler[],
  words: SaveWords,
  at: Position,
): EditStep {
  const writer = makeWriter(project);
  const runs = runsOf(mergedValues(rulers).map((value) => ({ value, isRest: false })));
  const rhythms = runs.map((run) => ({
    name: 'music.rhythm',
    slots: { count: run.count, value: fractionToText(run.value) },
  }));
  addAction(writer, words.rhythm, rhythms, at);
  return finish(writer, 'rhythm-maker.steps.saveRhythms');
}

// A note holding the drum, or a rest; several in a row go in a repeat, as v3's drum machine does.
function runBlock(writer: Writer, drum: string, run: Run): ProjectBlock {
  const sound: ProjectBlock = run.isRest
    ? { name: 'music.rest' }
    : { name: 'drums.play-drum', slots: { drum } };
  const value = fractionToText(run.value);
  const note = { name: 'music.note', slots: { value }, inside: { do: add(writer, sound) } };
  if (run.count === 1) return note;
  return { name: 'logic.repeat', slots: { times: run.count }, inside: { do: add(writer, note) } };
}

/** The one edit step "Save drum machine" applies: an action for each ruler, playing its drum in its rhythm. */
export function makeDrumMachineStep(
  project: Project,
  rulers: readonly Ruler[],
  words: SaveWords,
  at: Position,
): EditStep {
  const writer = makeWriter(project);
  rulers.forEach((ruler, index) => {
    const blocks = runsOf(ruler.cells).map((run) => runBlock(writer, ruler.drum, run));
    const name = words.drumAction.replace('{drum}', ruler.drum);
    addAction(writer, name, blocks, { x: at.x + index * GAP_BETWEEN_ACTIONS, y: at.y });
  });
  return finish(writer, 'rhythm-maker.steps.saveDrumMachine');
}
