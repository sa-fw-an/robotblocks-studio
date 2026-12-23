import { fieldOf } from '../json.ts';
import type { BlockSpecs } from './block-specs.ts';
import { asData, shortName } from './prompt-text.ts';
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

function slotText(specs: BlockSpecs, slot: TreeSlot): string {
  if (slot.kind === 'empty') return '(empty)';
  if (slot.kind === 'file') return 'a file';
  if (slot.kind === 'block') return `(${blockLine(specs, slot.block)})`;
  return plainText(slot.value);
}

// A block by its label, then its slots' values: one slot's alone, like `repeat 4`, or each with
// its label, like `set tempo beats per minute 90, beat value 1/4`.
function blockLine(specs: BlockSpecs, block: TreeBlock): string {
  const spec = specs.get(block.name);
  if (spec === undefined) return `${shortName(block.name)} (not a known block)`;
  const slots = block.slots.map(([name, slot]) => {
    if (block.slots.length === 1) return slotText(specs, slot);
    const label = spec.slots.find((part) => part.name === name)?.label ?? shortName(name);
    return `${label} ${slotText(specs, slot)}`;
  });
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

function addRun(lines: string[], run: string[], depth: number): void {
  if (run.length === 0) return;
  const words = run.length === 1 ? `note ${run.join('')}` : `notes ${run.join(', ')}`;
  lines.push(`${INDENT.repeat(depth)}${words}`);
  run.length = 0;
}

function addMouths(lines: string[], specs: BlockSpecs, block: TreeBlock, depth: number): void {
  const spec = specs.get(block.name);
  // A mouth's name helps only when the block has more than one, like then and else.
  const isNamed = block.mouths.length > 1;
  for (const [name, inside] of block.mouths) {
    const label = spec?.mouths.find((part) => part.name === name)?.label ?? shortName(name);
    if (isNamed) lines.push(`${INDENT.repeat(depth + 1)}[${label}]`);
    addBlocks(lines, specs, inside, depth + 1);
  }
}

function addBlocks(
  lines: string[],
  specs: BlockSpecs,
  blocks: readonly TreeBlock[],
  depth: number,
) {
  const run: string[] = [];
  for (const block of blocks) {
    const note = noteText(block);
    if (note !== undefined) {
      run.push(note);
      continue;
    }
    addRun(lines, run, depth);
    lines.push(`${INDENT.repeat(depth)}${blockLine(specs, block)}`);
    addMouths(lines, specs, block, depth);
  }
  addRun(lines, run, depth);
}

// When each kind of start block runs, by its trigger, so the model reads loose blocks as loose.
const RUNS_WHEN: Readonly<Record<string, string>> = {
  play: 'runs when Play is pressed',
  call: 'an action, run by a do block',
  tool: 'opens a tool',
  event: 'runs when its event happens',
};
const LOOSE = 'loose blocks, under no start block, so they never run';

function renderStack(specs: BlockSpecs, stack: readonly TreeBlock[], number: number): string {
  const spec = stack[0] === undefined ? undefined : specs.get(stack[0].name);
  const runs = spec?.shape === 'start' ? (RUNS_WHEN[spec.trigger] ?? 'a start block') : LOOSE;
  const lines = [`Stack ${String(number)} (${runs}):`];
  addBlocks(lines, specs, stack, 0);
  return lines.join('\n');
}

/** The project as plain text for the model: each stack under a heading that says when it runs, one
 * block a line by label and slots, a mouth's blocks indented, and a run of plain notes on one line. */
export function renderProject(specs: BlockSpecs, tree: ProjectTree): string {
  return asData(tree.map((stack, index) => renderStack(specs, stack, index + 1)).join('\n\n'));
}
