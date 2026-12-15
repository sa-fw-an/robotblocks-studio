import type { PlainValue } from '@rbs/plugin-api';
import type { CodeShape } from './code-shape';
import {
  CodeProblem,
  deeper,
  isNext,
  peek,
  take,
  takeIfNext,
  takeName,
  takeText,
  readUntil,
} from './code-reader';
import type { Reader } from './code-reader';
import type { Token } from './code-tokens';
import type { ReadBlock, ReadItem, ReadSlot } from './read-block';
import { fitsSlot } from './slot-check';
import { writeExample } from './write-example';
import { findSign } from './operators';
import { pluggedId } from './write-value';

const ESCAPED: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  '\\': '\\',
  "'": "'",
  '"': '"',
};

function readString(token: Token): string {
  const inner = token.text.slice(1, -1);
  return inner.replace(/\\(.)/g, (_whole, character: string) => {
    const escaped = ESCAPED[character];
    if (escaped === undefined) {
      throw new CodeProblem('problems.unexpected', token.line, { text: `\\${character}` });
    }
    return escaped;
  });
}

function readField(reader: Reader): [string, PlainValue] {
  const key = take(reader);
  if (key.kind !== 'name' && key.kind !== 'string') {
    throw new CodeProblem('problems.unexpected', key.line, { text: key.text });
  }
  takeText(reader, ':');
  return [key.kind === 'string' ? readString(key) : key.text, readLiteral(reader)];
}

const WORD_VALUES: Record<string, PlainValue> = { true: true, false: false, null: null };

function readNumber(token: Token, sign: string): number {
  const number = Number(sign + token.text);
  if (token.kind !== 'number' || !Number.isFinite(number)) {
    throw new CodeProblem('problems.unexpected', token.line, { text: token.text });
  }
  return number;
}

/** Reads a plain value: a number, a string, true, false, null, a list or an object. */
function readLiteral(reader: Reader): PlainValue {
  const token = take(reader);
  if (token.kind === 'string') return readString(token);
  if (token.kind === 'number') return readNumber(token, '');
  if (token.text === '-') return readNumber(take(reader), '-');
  if (token.kind === 'name' && Object.hasOwn(WORD_VALUES, token.text)) {
    return WORD_VALUES[token.text] ?? null;
  }
  if (token.text === '[') {
    return deeper(reader, token.line, () => readUntil(reader, ']', () => readLiteral(reader)));
  }
  if (token.text === '{') {
    const fields = deeper(reader, token.line, () =>
      readUntil(reader, '}', () => readField(reader)),
    );
    return Object.fromEntries(fields);
  }
  throw new CodeProblem('problems.unexpected', token.line, { text: token.text });
}

/** The values read for a block, by slot name. A different number of values than slots, or a value that doesn't fit its slot, is a problem. */
export function nameSlots(
  shape: CodeShape,
  values: readonly ReadSlot[],
  line: number,
): Record<string, ReadSlot> {
  if (values.length !== shape.slots.length) {
    throw new CodeProblem('problems.wrongParts', line, { text: writeExample(shape) });
  }
  const slots: Record<string, ReadSlot> = {};
  shape.slots.forEach((slot, index) => {
    const value = values[index];
    if (value === undefined) return;
    if (!fitsSlot(slot, value, shape.isPlain)) {
      throw new CodeProblem('problems.notFit', line, { text: slot.name });
    }
    slots[slot.name] = value;
  });
  return slots;
}

/** Reads `mouse.method(…)` for a block that gives a value, like `mouse.random(1, 10)`. */
function readValueCall(reader: Reader): ReadBlock {
  takeText(reader, 'mouse');
  takeText(reader, '.');
  const method = takeName(reader);
  const found = reader.shapes.byMethod.get(method.text);
  if (found === undefined)
    throw new CodeProblem('problems.unknownMethod', method.line, { text: method.text });
  if (found.shape.form !== 'value') {
    throw new CodeProblem('problems.notValue', method.line, { text: method.text });
  }
  takeText(reader, '(');
  const values = deeper(reader, method.line, () => readUntil(reader, ')', () => readSlot(reader)));
  const slots = nameSlots(found.shape, values, method.line);
  return { name: found.fullName, line: method.line, slots, inside: {} };
}

function readItem(reader: Reader): ReadItem {
  if (isNext(reader, 'mouse')) return { block: readValueCall(reader) };
  const line = peek(reader)?.line ?? reader.lastLine;
  const plain = readLiteral(reader);
  // The project saves a plugged block as `{ block: id }`, so typed code may not make one by hand.
  if (pluggedId(plain) !== undefined) {
    throw new CodeProblem('problems.unexpected', line, { text: 'block' });
  }
  return { plain };
}

// A block written as a sign, like `a + b`, with its values read. With the logic plugin off, the
// sign is a word the code can't read.
function makeOperatorBlock(
  reader: Reader,
  fullName: string,
  sign: Token,
  values: ReadItem[],
): ReadBlock {
  const shape = reader.shapes.byName.get(fullName);
  if (shape === undefined) {
    throw new CodeProblem('problems.unexpected', sign.line, { text: sign.text });
  }
  const slots = nameSlots(shape, values, sign.line);
  return { name: fullName, line: sign.line, slots, inside: {} };
}

/** Reads one value beside a sign: `( … )`, `!value`, a value block or a plain value. */
function readOperand(reader: Reader): ReadItem {
  const first = peek(reader);
  const line = first?.line ?? reader.lastLine;
  if (takeIfNext(reader, '(')) {
    const inner = deeper(reader, line, () => readExpression(reader, 0));
    takeText(reader, ')');
    return inner;
  }
  if (first === undefined || first.text !== '!') return readItem(reader);
  take(reader);
  const value = deeper(reader, line, () => readOperand(reader));
  return { block: makeOperatorBlock(reader, 'logic.not', first, [value]) };
}

// The next sign between two values, if it holds at least as tightly as `lowest`.
function nextSign(reader: Reader, lowest: number) {
  const token = peek(reader);
  const found = token?.kind === 'sign' ? findSign(token.text) : undefined;
  return found !== undefined && found.precedence >= lowest ? found : undefined;
}

/** Reads values joined by signs, like `a + b * 2`, taking only signs at least as tight as `lowest`. Each sign takes the values to its left first, as in JavaScript. */
function readExpression(reader: Reader, lowest: number): ReadItem {
  let left = readOperand(reader);
  let found = nextSign(reader, lowest);
  while (found !== undefined) {
    const sign = take(reader);
    const right = readExpression(reader, found.precedence + 1);
    left = { block: makeOperatorBlock(reader, found.fullName, sign, [left, right]) };
    found = nextSign(reader, lowest);
  }
  return left;
}

/** Reads what goes in one slot: a value, a value block, values joined by signs, or a list of these for a slot that grows. */
export function readSlot(reader: Reader): ReadSlot {
  const line = peek(reader)?.line ?? reader.lastLine;
  if (!takeIfNext(reader, '[')) return readExpression(reader, 0);
  const readItemOfList = () => readExpression(reader, 0);
  return { list: deeper(reader, line, () => readUntil(reader, ']', readItemOfList)) };
}
