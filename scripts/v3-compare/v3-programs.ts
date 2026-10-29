import type { Plain } from '../v3-examples/read-v3-file.ts';

// Builds small v3 projects, as v3 itself saves them: `[id, name, x, y, connections]`.
// A block's connections are the block above it, then its arguments, then its inside, then the next block.

/** A note: its length as a fraction of a whole note (4 is a quarter), and its pitches. */
export type V3Note = { lengthDivisor: number; pitches: [solfege: string, octave: number][] };

type Blocks = Plain[][];

function add(blocks: Blocks, name: Plain, connections: (number | null)[]): number {
  const id = blocks.length;
  blocks.push([id, name, 0, 0, connections]);
  return id;
}

function addValue(blocks: Blocks, kind: string, value: string | number, parent: number): number {
  return add(blocks, [kind, { value }], [parent]);
}

// Each connection list ends with the next block, which is filled in once that block is made.
function link(blocks: Blocks, from: number, to: number): void {
  const connections = blocks[from]?.[4];
  if (Array.isArray(connections)) connections[connections.length - 1] = to;
}

// A list of blocks, each joined below the last. Gives the first and the last.
type Stack = { first: number; last: number };
type MakeStack = (blocks: Blocks, parent: number) => Stack;

function addStack(blocks: Blocks, parent: number, makers: MakeStack[]): number | null {
  let first: number | null = null;
  let above = parent;
  for (const make of makers) {
    const stack = make(blocks, above);
    if (first === null) first = stack.first;
    else link(blocks, above, stack.first);
    above = stack.last;
  }
  return first;
}

// v3 saves a hidden block after each block with an inside, and joins the next block to it.
function clamp(
  name: string,
  makeArgument: (blocks: Blocks, parent: number) => number,
  inside: MakeStack[],
): MakeStack {
  return (blocks, parent) => {
    const id = add(blocks, name, [parent, null, null, null]);
    const connections = blocks[id]?.[4];
    if (!Array.isArray(connections)) return { first: id, last: id };
    connections[1] = makeArgument(blocks, id);
    connections[2] = addStack(blocks, id, inside);
    const hidden = add(blocks, 'hidden', [id, null]);
    connections[3] = hidden;
    return { first: id, last: hidden };
  };
}

function pitch(solfege: string, octave: number): MakeStack {
  return (blocks, parent) => {
    const id = add(blocks, 'pitch', [parent, null, null, null]);
    const connections = blocks[id]?.[4];
    if (Array.isArray(connections)) {
      connections[1] = addValue(blocks, 'solfege', solfege, id);
      connections[2] = addValue(blocks, 'number', octave, id);
    }
    return { first: id, last: id };
  };
}

function drum(drumName: string): MakeStack {
  return (blocks, parent) => {
    const id = add(blocks, 'playdrum', [parent, null, null]);
    const connections = blocks[id]?.[4];
    if (Array.isArray(connections)) connections[1] = addValue(blocks, 'drumname', drumName, id);
    return { first: id, last: id };
  };
}

function fraction(divisor: number) {
  return (blocks: Blocks, parent: number): number => {
    const id = add(blocks, 'divide', [parent, null, null]);
    const connections = blocks[id]?.[4];
    if (Array.isArray(connections)) {
      connections[1] = addValue(blocks, 'number', 1, id);
      connections[2] = addValue(blocks, 'number', divisor, id);
    }
    return id;
  };
}

function vspace(): MakeStack {
  return (blocks, parent) => {
    const id = add(blocks, 'vspace', [parent, null]);
    return { first: id, last: id };
  };
}

function note({ lengthDivisor, pitches }: V3Note): MakeStack {
  const inside = [vspace(), ...pitches.map(([solfege, octave]) => pitch(solfege, octave))];
  return clamp('newnote', fraction(lengthDivisor), inside);
}

function drumNote(lengthDivisor: number, drumNames: string[]): MakeStack {
  return clamp('newnote', fraction(lengthDivisor), drumNames.map(drum));
}

function project(inside: MakeStack[]): Plain[][] {
  const blocks: Blocks = [];
  const start = add(blocks, ['start', { collapsed: false }], [null, null, null]);
  const connections = blocks[start]?.[4];
  if (Array.isArray(connections)) connections[1] = addStack(blocks, start, inside);
  return blocks;
}

function withVoice(voice: string, inside: MakeStack[]): MakeStack {
  return clamp(
    'settimbre',
    (blocks, parent) => addValue(blocks, 'voicename', voice, parent),
    inside,
  );
}

/** Notes played on one instrument. */
export function melody(voice: string, notes: V3Note[]): Plain[][] {
  return project([withVoice(voice, notes.map(note))]);
}

/** Notes on one instrument inside a crescendo that adds `change` to the volume each note. */
export function crescendo(voice: string, change: number, notes: V3Note[]): Plain[][] {
  const swell = clamp(
    'crescendo',
    (blocks, parent) => addValue(blocks, 'number', change, parent),
    notes.map(note),
  );
  return project([withVoice(voice, [swell])]);
}

/** Drum hits, each step a list of drums played together. */
export function drumGroove(lengthDivisor: number, steps: string[][]): Plain[][] {
  return project(steps.map((drumNames) => drumNote(lengthDivisor, drumNames)));
}
