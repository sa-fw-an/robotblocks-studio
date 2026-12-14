import { compareFractions, fractionToText, subtractFractions } from '@rbs/plugin-api';
import type {
  BlockId,
  Change,
  EditStep,
  Fraction,
  Position,
  Project,
  ProjectBlock,
} from '@rbs/plugin-api';
import { cellStarts, isDrumRuler, soundName } from './rulers';
import type { Ruler, RulerCell } from './rulers';

// Ids only need to be new inside this project. Numbered ids keep the golden files the same each time.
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

/** Pieces in a row with the same length and the same rest: they are written as one block. */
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

// A taken name gets a number, like "rhythm1", so each call finds one action.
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

/** Groups pieces in a row that have the same length and the same rest, to count them into one block. */
export function runsOf(cells: readonly RulerCell[]): Run[] {
  const runs: Run[] = [];
  for (const cell of cells) {
    const last = runs.at(-1);
    if (last !== undefined && isSameRun(last, cell)) last.count += 1;
    else runs.push({ count: 1, value: cell.value, isRest: cell.isRest });
  }
  return runs;
}

/** Every place any ruler splits, merged into one list of lengths. Rests are not kept. */
export function mergedValues(rulers: readonly Ruler[]): Fraction[] {
  const places = new Map<string, Fraction>();
  for (const ruler of rulers) {
    for (const start of cellStarts(ruler)) places.set(fractionToText(start), start);
  }
  const sorted = [...places.values()].toSorted(compareFractions);
  return sorted.slice(1).map((place, index) => subtractFractions(place, sorted[index] ?? place));
}

/** Where the saved actions go: to the right of the tool block's stack, or near the corner without one. */
export function placeFor(project: Project, toolBlock: BlockId | undefined): Position {
  const toolStack = project.stacks.find((stack) => stack.top === toolBlock);
  if (toolStack === undefined) return { ...CORNER };
  return { x: toolStack.x + GAP_BESIDE_TOOL, y: toolStack.y };
}

/** The one edit step "Save rhythms" applies: an action of rhythm blocks, merged from every ruler. */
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

// An instrument ruler's notes play middle C, a pitch letters spell the same in every key.
const MIDDLE_C = { name: 'C', octave: 4 };

// What a sounding piece holds: a drum hit, or a pitch the instrument around it plays.
function soundBlock(ruler: Ruler): ProjectBlock {
  if (isDrumRuler(ruler)) return { name: 'drums.play-drum', slots: { drum: soundName(ruler) } };
  return { name: 'music.pitch', slots: { pitch: MIDDLE_C } };
}

// A note holding the sound, or a rest; several in a row go in a repeat.
function runBlock(writer: Writer, ruler: Ruler, run: Run): ProjectBlock {
  const sound = run.isRest ? { name: 'music.rest' } : soundBlock(ruler);
  const value = fractionToText(run.value);
  const note = { name: 'music.note', slots: { value }, inside: { do: add(writer, sound) } };
  if (run.count === 1) return note;
  return { name: 'logic.repeat', slots: { times: run.count }, inside: { do: add(writer, note) } };
}

// An instrument ruler's notes go inside a set-instrument, so they play on that instrument.
function rulerBlocks(writer: Writer, ruler: Ruler): ProjectBlock[] {
  const notes = runsOf(ruler.cells).map((run) => runBlock(writer, ruler, run));
  if (isDrumRuler(ruler)) return notes;
  const first = addChain(writer, notes);
  const setInstrument = { name: 'music.set-instrument', slots: { instrument: ruler.sound } };
  return [first === undefined ? setInstrument : { ...setInstrument, inside: { do: first } }];
}

/** The one edit step "Save drum machine" applies: an action for each ruler, playing its sound in its rhythm. */
export function makeDrumMachineStep(
  project: Project,
  rulers: readonly Ruler[],
  words: SaveWords,
  at: Position,
): EditStep {
  const writer = makeWriter(project);
  rulers.forEach((ruler, index) => {
    const name = words.drumAction.replace('{drum}', soundName(ruler));
    const place = { x: at.x + index * GAP_BETWEEN_ACTIONS, y: at.y };
    addAction(writer, name, rulerBlocks(writer, ruler), place);
  });
  return finish(writer, 'rhythm-maker.steps.saveDrumMachine');
}
