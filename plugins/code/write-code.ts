import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { CodeShape } from './code-shape';
import type { CodeShapes } from './code-shapes';
import { COMMENT_BLOCK, writeCommentLine } from './comment-block';
import { canWriteStatement, writeArguments } from './write-expression';
import type { CodeSource } from './write-expression';

/** One line of the code, and the block it was written from, if any. */
export type CodeLine = { text: string; block?: BlockId };

/** The mark at the start of a line that stands for a block the code can't show. */
export const CANT_SHOW_MARK = '// !';

/** The comment at the end of the line that opens a block's first mouth, which says the block is folded in the editor. */
export const FOLDED_MARK = '// folded';

const INDENT = '  ';
const LOOP_NAMES = ['i', 'j', 'k'];

type Writer = CodeSource & { lines: CodeLine[]; cantShowWords: string };

// Where a line sits: how far it is indented, and how many repeat loops are around it.
type Place = { depth: number; loops: number };

function addLine(writer: Writer, place: Place, text: string, block?: BlockId): void {
  // A value block with a mouth takes several lines, and they all belong to the block it is plugged into.
  for (const line of text.split('\n')) {
    writer.lines.push({ text: INDENT.repeat(place.depth) + line, block });
  }
}

// i, j and k as in every JavaScript book, then i3, i4… for loops deeper than that.
function loopName(loops: number): string {
  return LOOP_NAMES[loops] ?? `i${String(loops)}`;
}

function inside(place: Place): Place {
  return { ...place, depth: place.depth + 1 };
}

// The line that opens a block's first mouth, with the folded mark when it is folded.
function openingLine(block: ProjectBlock, opening: string): string {
  return block.collapsed === true ? `${opening} ${FOLDED_MARK}` : opening;
}

// One block being written: where it is, and how it is written.
type Spot = { id: BlockId; block: ProjectBlock; shape: CodeShape; place: Place };

// A call block: `await mouse.method(slots);`, or with each mouth as an `async () => { … }`.
function writeCall(writer: Writer, { id, block, shape, place }: Spot): void {
  if (shape.form !== 'call' && shape.form !== 'value') return;
  const call = `await mouse.${shape.method}(`;
  const args = writeArguments(writer, block, shape);
  if (shape.mouths.length === 0) {
    addLine(writer, place, `${call}${args.join(', ')});`, id);
    return;
  }
  const opening = `${call}${[...args, 'async () => {'].join(', ')}`;
  addLine(writer, place, openingLine(block, opening), id);
  shape.mouths.forEach((mouth, index) => {
    if (index > 0) addLine(writer, place, '}, async () => {', id);
    writeChain(writer, block.inside?.[mouth], inside(place));
  });
  addLine(writer, place, '});', id);
}

// A loop written as plain JavaScript: `opening {`, its mouth, then `}`.
function writeBraces(writer: Writer, spot: Spot, opening: string, inner: Place): void {
  const { id, block, shape, place } = spot;
  const [mouth = ''] = shape.mouths;
  addLine(writer, place, openingLine(block, `${opening} {`), id);
  writeChain(writer, block.inside?.[mouth], inner);
  addLine(writer, place, '}', id);
}

// The one block a mouth holds, or undefined when it holds none or more than one.
function onlyBlockIn(writer: Writer, id: BlockId | undefined): ProjectBlock | undefined {
  const block = id === undefined ? undefined : writer.project.blocks[id];
  return block?.next === undefined ? block : undefined;
}

// The block alone in an if-else's else mouth, when it is an if or if-else written as code.
function findElseIf(writer: Writer, spot: Spot, elseMouth: string): Spot | undefined {
  const id = spot.block.inside?.[elseMouth];
  const block = onlyBlockIn(writer, id);
  if (id === undefined || block === undefined) return undefined;
  const shape = writer.shapes.byName.get(block.name);
  const isIf = shape?.form === 'if' || shape?.form === 'if-else';
  if (shape === undefined || !isIf || !canWriteStatement(writer, block)) return undefined;
  return { id, block, shape, place: spot.place };
}

// `if (…) { … }`, with `} else { … }` for if-else. An else mouth that holds only an if or
// if-else is written `} else if (…) {`, and the last `}` closes them all.
function writeIf(writer: Writer, spot: Spot, firstWords: string): void {
  const { id, block, shape, place } = spot;
  const [test = ''] = writeArguments(writer, block, shape);
  const [thenMouth = '', elseMouth] = shape.mouths;
  addLine(writer, place, openingLine(block, `${firstWords}if (${test}) {`), id);
  writeChain(writer, block.inside?.[thenMouth], inside(place));
  const elseIf = elseMouth === undefined ? undefined : findElseIf(writer, spot, elseMouth);
  if (elseIf !== undefined) {
    writeIf(writer, elseIf, '} else ');
    return;
  }
  if (elseMouth !== undefined) {
    addLine(writer, place, '} else {', id);
    writeChain(writer, block.inside?.[elseMouth], inside(place));
  }
  addLine(writer, place, '}', id);
}

function writeKnown(writer: Writer, spot: Spot): void {
  const { block, shape, place } = spot;
  const [firstSlot = ''] = writeArguments(writer, block, shape);
  switch (shape.form) {
    case 'call':
    case 'value':
      writeCall(writer, spot);
      return;
    case 'repeat': {
      const name = loopName(place.loops);
      const opening = `for (let ${name} = 0; ${name} < ${firstSlot}; ${name}++)`;
      writeBraces(writer, spot, opening, { depth: place.depth + 1, loops: place.loops + 1 });
      return;
    }
    case 'if':
    case 'if-else':
      writeIf(writer, spot, '');
      return;
    case 'while':
      writeBraces(writer, spot, `while (${firstSlot})`, inside(place));
  }
}

function writeStatement(writer: Writer, id: BlockId, place: Place): void {
  const block = writer.project.blocks[id];
  if (block === undefined) return;
  const shape = writer.shapes.byName.get(block.name);
  if (shape === undefined || !canWriteStatement(writer, block)) {
    addLine(writer, place, `${CANT_SHOW_MARK} ${block.name}: ${writer.cantShowWords}`, id);
    return;
  }
  const commentLine =
    block.name === COMMENT_BLOCK ? writeCommentLine(block.slots?.text ?? '') : undefined;
  if (commentLine !== undefined) {
    addLine(writer, place, commentLine, id);
    return;
  }
  writeKnown(writer, { id, block, shape, place });
}

function writeChain(writer: Writer, first: BlockId | undefined, place: Place): void {
  for (let id = first; id !== undefined; id = writer.project.blocks[id]?.next) {
    writeStatement(writer, id, place);
  }
}

// The mouth of a value block, ready to be the last argument of its call.
function writeValueMouth(writer: Writer, block: ProjectBlock, mouth: string): string {
  const inner: Writer = { ...writer, lines: [] };
  writeChain(inner, block.inside?.[mouth], { depth: 1, loops: 0 });
  const lines = inner.lines.map((line) => line.text);
  return [openingLine(block, 'async () => {'), ...lines, '}'].join('\n');
}

/** The project's stacks as JavaScript, one `async function` per stack, in stack order. A block with no code shape is a `// !` line. */
export function writeCode(project: Project, shapes: CodeShapes, cantShowWords: string): CodeLine[] {
  const writer: Writer = {
    project,
    shapes,
    lines: [],
    cantShowWords,
    writeMouth: (block, mouth) => writeValueMouth(writer, block, mouth),
  };
  project.stacks.forEach((stack, index) => {
    if (index > 0) writer.lines.push({ text: '' });
    writer.lines.push({ text: `async function stack${String(index + 1)}(mouse) {` });
    writeChain(writer, stack.top, { depth: 1, loops: 0 });
    writer.lines.push({ text: '}' });
  });
  return writer.lines;
}

/** The code as one text, a line each, ending with a new line, as Copy code and the .js file give it. */
export function joinCode(lines: readonly CodeLine[]): string {
  return `${lines.map((line) => line.text).join('\n')}\n`;
}
