import { findForm } from './code-shapes';
import type { CodeShapes } from './code-shapes';
import {
  CodeProblem,
  deeper,
  peek,
  startReading,
  takeComment,
  takeIfNext,
  takeName,
  takeText,
} from './code-reader';
import type { Reader } from './code-reader';
import type { Token } from './code-tokens';
import { COMMENT_BLOCK, readCommentText } from './comment-block';
import type { JavaScriptForm } from './method-names';
import type { ReadBlock, ReadMouth, ReadSlot, ReadStack } from './read-block';
import { makeBlock, nameSlots, readArguments, readSlot, splitArguments } from './read-value';
import type { BlockParts } from './read-value';
import { writeExample } from './write-example';

// A Start block is only ever alone at the top of a stack.
function checkStarts(reader: Reader, chain: readonly ReadBlock[], isStackTop: boolean): void {
  const isAloneAtTop = isStackTop && chain.length === 1;
  for (const block of chain) {
    const shape = reader.shapes.byName.get(block.name);
    if (shape?.isStart === true && !isAloneAtTop) {
      throw new CodeProblem('problems.startAlone', block.line, { text: writeExample(shape) });
    }
  }
}

// Nothing goes below an End block, like forever.
function checkEnds(reader: Reader, chain: readonly ReadBlock[]): void {
  chain.slice(0, -1).forEach((block, index) => {
    const shape = reader.shapes.byName.get(block.name);
    const below = chain[index + 1];
    if (shape?.isEnd !== true || below === undefined) return;
    throw new CodeProblem('problems.nothingAfter', below.line, { text: writeExample(shape) });
  });
}

// A `//` line of its own is a comment block, or only a comment with the logic plugin off.
function readComment(reader: Reader, comment: Token): ReadBlock | undefined {
  const shape = reader.shapes.byName.get(COMMENT_BLOCK);
  if (shape === undefined) return undefined;
  const slots = nameSlots(shape, [{ plain: readCommentText(comment.text) }], comment.line);
  return { name: COMMENT_BLOCK, line: comment.line, slots, inside: {} };
}

// The statements up to the closing `}`. A comment is looked for first, so one just before `}` counts.
function readStatements(reader: Reader): ReadBlock[] {
  const blocks: ReadBlock[] = [];
  let comment = takeComment(reader);
  while (comment !== undefined || !takeIfNext(reader, '}')) {
    const block = comment === undefined ? readStatement(reader) : readComment(reader, comment);
    if (block !== undefined) blocks.push(block);
    comment = takeComment(reader);
  }
  return blocks;
}

/** Reads `{ statements }`: one mouth, or a whole stack. */
function readBody(reader: Reader, isStackTop = false): ReadMouth {
  const open = takeText(reader, '{');
  const chain = deeper(reader, open.line, () => readStatements(reader));
  checkStarts(reader, chain, isStackTop);
  checkEnds(reader, chain);
  return { line: open.line, blocks: chain };
}

/** Reads `await mouse.method(…);`. */
function readCall(reader: Reader): ReadBlock {
  takeIfNext(reader, 'await');
  takeText(reader, 'mouse');
  takeText(reader, '.');
  const method = takeName(reader);
  const found = reader.shapes.byMethod.get(method.text);
  if (found === undefined) {
    throw new CodeProblem('problems.unknownMethod', method.line, { text: method.text });
  }
  if (found.shape.form !== 'call') {
    throw new CodeProblem('problems.notCommand', method.line, { text: writeExample(found.shape) });
  }
  const args = readArguments(reader, method.line);
  takeIfNext(reader, ';');
  return makeBlock(
    reader,
    found.fullName,
    found.shape,
    splitArguments(args, found.shape, method.line),
  );
}

// `( test )` after if or while.
function readTest(reader: Reader): ReadSlot {
  takeText(reader, '(');
  const test = readSlot(reader);
  takeText(reader, ')');
  return test;
}

function readLoopName(reader: Reader, name: string): void {
  const token = takeName(reader);
  if (token.text !== name) throw new CodeProblem('problems.loopName', token.line, { text: name });
}

// Any other loop, like one that counts down, is told the whole way to write it, not only the sign that is wrong.
function takeLoopSign(reader: Reader, name: string, text: string, line: number): void {
  if (takeIfNext(reader, text)) return;
  const example = `for (let ${name} = 0; ${name} < 4; ${name}++)`;
  throw new CodeProblem('problems.loopHead', line, { text: example });
}

/** Reads `for (let i = 0; i < times; i++) { … }` as a repeat. */
function readRepeat(reader: Reader, line: number): ReadBlock {
  takeText(reader, '(');
  takeText(reader, 'let');
  const name = takeName(reader).text;
  takeText(reader, '=');
  takeLoopSign(reader, name, '0', line);
  takeText(reader, ';');
  readLoopName(reader, name);
  takeLoopSign(reader, name, '<', line);
  const times = readSlot(reader);
  takeText(reader, ';');
  readLoopName(reader, name);
  takeLoopSign(reader, name, '++', line);
  takeText(reader, ')');
  return makeJavaScriptBlock(reader, 'repeat', {
    line,
    values: [times],
    mouths: [readBody(reader)],
  });
}

// The word each piece of plain JavaScript starts with.
const FIRST_WORDS: Record<JavaScriptForm, string> = {
  repeat: 'for',
  if: 'if',
  'if-else': 'if',
  while: 'while',
};

// With the plugin of these blocks off, `for`, `if` and `while` are words the code can't read.
function makeJavaScriptBlock(reader: Reader, form: JavaScriptForm, parts: BlockParts): ReadBlock {
  const found = findForm(reader.shapes, form);
  if (found === undefined) {
    throw new CodeProblem('problems.unexpected', parts.line, { text: FIRST_WORDS[form] });
  }
  return makeBlock(reader, found.fullName, found.shape, parts);
}

// After `else`: `{ … }`, or `if (…) { … }`, which is an if or if-else alone in the else mouth.
function readElse(reader: Reader): ReadMouth {
  const elseIf = peek(reader);
  if (elseIf === undefined || !takeIfNext(reader, 'if')) return readBody(reader);
  const block = deeper(reader, elseIf.line, () => readIf(reader, elseIf.line));
  return { line: elseIf.line, blocks: [block] };
}

/** Reads `if (test) { … }`, with `else { … }` or `else if …` after it for if-else. */
function readIf(reader: Reader, line: number): ReadBlock {
  const values = [readTest(reader)];
  const then = readBody(reader);
  if (!takeIfNext(reader, 'else'))
    return makeJavaScriptBlock(reader, 'if', { line, values, mouths: [then] });
  return makeJavaScriptBlock(reader, 'if-else', { line, values, mouths: [then, readElse(reader)] });
}

function readStatement(reader: Reader): ReadBlock {
  const first = peek(reader);
  const line = first?.line ?? reader.lastLine;
  if (takeIfNext(reader, 'for')) return readRepeat(reader, line);
  if (takeIfNext(reader, 'if')) return readIf(reader, line);
  if (!takeIfNext(reader, 'while')) return readCall(reader);
  const values = [readTest(reader)];
  return makeJavaScriptBlock(reader, 'while', { line, values, mouths: [readBody(reader)] });
}

// `async function stack1(mouse) { … }`: the name may be any name.
function readStack(reader: Reader): ReadStack {
  takeText(reader, 'async');
  takeText(reader, 'function');
  const name = takeName(reader).text;
  takeText(reader, '(');
  takeText(reader, 'mouse');
  takeText(reader, ')');
  return { name, blocks: readBody(reader, true).blocks };
}

function readStacks(text: string, shapes: CodeShapes): ReadStack[] {
  const reader = startReading(text, shapes, (inner) => readBody(inner));
  const stacks: ReadStack[] = [];
  while (peek(reader) !== undefined) stacks.push(readStack(reader));
  return stacks.filter((stack) => stack.blocks.length > 0);
}

/** Reads the code into stacks of the blocks in `shapes`, top to bottom, or gives the first problem. The code is only read, never run. */
export function readCode(
  text: string,
  shapes: CodeShapes,
): { stacks: ReadStack[] } | { problem: CodeProblem } {
  try {
    return { stacks: readStacks(text, shapes) };
  } catch (error) {
    if (error instanceof CodeProblem) return { problem: error };
    throw error;
  }
}
