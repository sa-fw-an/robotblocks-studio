import { fieldOf } from '../json.ts';
import type { BlockSpecs } from './block-specs.ts';
import { asData, cutText, shortName } from './prompt-text.ts';
import type { ProjectTree, TreeBlock, TreeSlot } from './project-reader.ts';

const INDENT = '  ';
// A note value written as a fraction, like 1/4, as a plain note's value slot holds it.
const FRACTION = /^\d+\/\d+$/;
// A pitch as a plain note holds it, like { name: 'sol', octave: 4 } or { name: 'F#', octave: 4 }.
const PITCH_NAME = /^([A-G]|do|re|mi|fa|sol|la|ti)(#|b|♯|♭)?$/;

function pitchText(value: unknown): string | undefined {
  const name = fieldOf(value, 'name');
  const octave = fieldOf(value, 'octave');
  if (typeof name !== 'string' || typeof octave !== 'number' || !PITCH_NAME.test(name))
    return undefined;
  return `${name.replace('♯', '#').replace('♭', 'b')}${String(octave)}`;
}

function plainText(value: unknown): string {
  // A learner's text stays on its line: a line break in it would start a line of the prompt.
  if (typeof value === 'string') return value.split(/\s+/).join(' ');
  if (Array.isArray(value)) return value.map(plainText).join(', ');
  return pitchText(value) ?? JSON.stringify(value);
}

function slotText(specs: BlockSpecs, slot: TreeSlot, room: number): string {
  if (slot.kind === 'empty') return '(empty)';
  if (slot.kind === 'file') return 'a file';
  if (slot.kind === 'block') return `(${blockLine(specs, slot.block, room)})`;
  return cutText(plainText(slot.value), room);
}

// A block by its label, then its slots' values: one slot's alone, like `repeat 4`, or each with
// its label, like `set tempo beats per minute 90, beat value 1/4`. No more slots once the room is used.
function blockLine(specs: BlockSpecs, block: TreeBlock, room: number): string {
  const spec = specs.get(block.name);
  if (spec === undefined) return `${shortName(block.name)} (not a known block)`;
  const slots: string[] = [];
  let left = room;
  for (const [name, slot] of block.slots) {
    if (left <= 0) break;
    const label = spec.slots.find((part) => part.name === name)?.label ?? shortName(name);
    const text = slotText(specs, slot, left);
    slots.push(block.slots.length === 1 ? text : `${label} ${text}`);
    left -= label.length + text.length;
  }
  return [spec.label, slots.join(', ')].join(' ').trim();
}

// The only plain value in a block's only slot, like a note's value, or undefined when it has another shape.
function onlyPlainSlot(block: TreeBlock, name: string): unknown {
  const [slotName, slot] = block.slots.length === 1 ? (block.slots[0] ?? []) : [];
  return slotName === name && slot?.kind === 'plain' ? slot.value : undefined;
}

// What a plain note sounds: `rest`, or a pitch like `sol4`; undefined for anything else.
function soundText(sound: TreeBlock): string | undefined {
  if (sound.name === 'music.rest' && sound.slots.length === 0) return 'rest';
  return sound.name === 'music.pitch' ? pitchText(onlyPlainSlot(sound, 'pitch')) : undefined;
}

// The one block in a note's do mouth, or undefined when it holds none or more than one.
function onlyBlockInside(note: TreeBlock): TreeBlock | undefined {
  const [mouthName, inside] = note.mouths.length === 1 ? (note.mouths[0] ?? []) : [];
  return mouthName === 'do' && inside?.length === 1 ? inside[0] : undefined;
}

/** A plain note, like `sol4 1/4` or `rest 1/8`: a note with a fraction value and one pitch or rest
 * inside, or undefined for any other block. A run of them is written on one line, so a long song stays short. */
function noteText(block: TreeBlock): string | undefined {
  if (block.name !== 'music.note') return undefined;
  const length = onlyPlainSlot(block, 'value');
  const inside = onlyBlockInside(block);
  if (typeof length !== 'string' || !FRACTION.test(length) || inside === undefined)
    return undefined;
  const sound = soundText(inside);
  return sound === undefined ? undefined : `${sound} ${length}`;
}

/** A stack's lines so far, and how many more characters there is room for. */
type Writing = { specs: BlockSpecs; lines: string[]; room: number };

function addLine(writing: Writing, depth: number, text: string): void {
  const line = `${INDENT.repeat(depth)}${text}`;
  writing.lines.push(line);
  writing.room -= line.length;
}

function addRun(writing: Writing, run: string[], depth: number): void {
  if (run.length === 0) return;
  addLine(writing, depth, run.length === 1 ? `note ${run.join('')}` : `notes ${run.join(', ')}`);
  run.length = 0;
}

function addMouths(writing: Writing, block: TreeBlock, depth: number): void {
  const spec = writing.specs.get(block.name);
  // A mouth's name helps only when the block has more than one, like then and else.
  const isNamed = block.mouths.length > 1;
  for (const [name, inside] of block.mouths) {
    if (writing.room <= 0) return;
    const label = spec?.mouths.find((part) => part.name === name)?.label ?? shortName(name);
    if (isNamed) addLine(writing, depth + 1, `[${label}]`);
    addBlocks(writing, inside, depth + 1);
  }
}

function addBlocks(writing: Writing, blocks: readonly TreeBlock[], depth: number): void {
  const run: string[] = [];
  for (const block of blocks) {
    if (writing.room <= 0) return;
    const note = noteText(block);
    if (note !== undefined) {
      run.push(note);
      continue;
    }
    addRun(writing, run, depth);
    addLine(writing, depth, blockLine(writing.specs, block, writing.room));
    addMouths(writing, block, depth);
  }
  addRun(writing, run, depth);
}

// When each kind of start block runs, by its trigger, so the model reads loose blocks as loose.
const RUNS_WHEN: Readonly<Record<string, string>> = {
  play: 'runs when Play is pressed',
  call: 'an action, run by a do block',
  tool: 'opens a tool',
  event: 'runs when its event happens',
};
const LOOSE = 'loose blocks, under no start block, so they never run';

function stackHeading(specs: BlockSpecs, stack: readonly TreeBlock[], number: number): string {
  const spec = stack[0] === undefined ? undefined : specs.get(stack[0].name);
  const runs = spec?.shape === 'start' ? (RUNS_WHEN[spec.trigger] ?? 'a start block') : LOOSE;
  return `Stack ${String(number)} (${runs}):`;
}

// More than the biggest request holds, so a project cut here would never have been sent whole.
const MOST_PROJECT_CHARS = 200_000;

/** The project as text for the model: each stack under a heading that says when it runs, one block a line, and a run
 * of plain notes on one line. Once `room` characters are written, the rest of the stacks are only headings. */
export function renderProject(
  specs: BlockSpecs,
  tree: ProjectTree,
  room = MOST_PROJECT_CHARS,
): string {
  let left = room;
  const stacks = tree.map((stack, index) => {
    const lines = [stackHeading(specs, stack, index + 1)];
    const writing: Writing = { specs, lines, room: left };
    addBlocks(writing, stack, 0);
    left = writing.room;
    return lines.join('\n');
  });
  return asData(stacks.join('\n\n'));
}
