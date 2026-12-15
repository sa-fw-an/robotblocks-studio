import type { CodeShapes } from './code-shapes';
import { readTokens } from './code-tokens';
import type { Token } from './code-tokens';
import { FOLDED_MARK } from './write-code';

// Deeper than any program a person writes, and shallow enough that reading never runs out of stack.
const MOST_DEPTH = 200;

// The line the code view writes for a block it can't show, like `// ! media.image: words`.
// Any other comment that starts with `// !` is the person's own.
const CANT_SHOW_LINE = /^\/\/ ! \S+: /;

/** Why the code can't be made into blocks: a text key, its line, and the words for each `{mark}` in it. */
export class CodeProblem extends Error {
  constructor(
    readonly key: string,
    readonly line: number,
    readonly marks: Record<string, string> = {},
  ) {
    super(`${key} on line ${String(line)}`);
  }
}

/** The tokens still to read, without spaces and comments, how deeply nested the reading is now, the lines marked folded, and the blocks the code may name. */
export type Reader = {
  tokens: Token[];
  next: number;
  depth: number;
  lastLine: number;
  foldedLines: Set<number>;
  shapes: CodeShapes;
};

/** A reader for code text. A `// !` line, or a character the code view doesn't read, is a problem. */
export function startReading(text: string, shapes: CodeShapes): Reader {
  const all = readTokens(text);
  for (const token of all) {
    if (token.kind === 'comment' && CANT_SHOW_LINE.test(token.text)) {
      throw new CodeProblem('problems.cantShow', token.line);
    }
    if (token.kind === 'unknown') {
      throw new CodeProblem('problems.unexpected', token.line, { text: token.text.charAt(0) });
    }
  }
  const tokens = all.filter((token) => token.kind !== 'space' && token.kind !== 'comment');
  const folded = all.filter(
    (token) => token.kind === 'comment' && token.text.trim() === FOLDED_MARK,
  );
  const foldedLines = new Set(folded.map((token) => token.line));
  return { tokens, next: 0, depth: 0, lastLine: all.at(-1)?.line ?? 1, foldedLines, shapes };
}

/** The next token, without taking it, or undefined at the end. */
export function peek(reader: Reader): Token | undefined {
  return reader.tokens[reader.next];
}

/** Whether the next token is exactly this text. */
export function isNext(reader: Reader, text: string): boolean {
  return peek(reader)?.text === text;
}

/** Takes the next token. The end of the code here is a problem. */
export function take(reader: Reader): Token {
  const token = peek(reader);
  if (token === undefined) throw new CodeProblem('problems.endOfCode', reader.lastLine);
  reader.next += 1;
  return token;
}

/** Takes the next token, which must be exactly this text. */
export function takeText(reader: Reader, text: string): Token {
  const token = take(reader);
  if (token.text !== text) throw new CodeProblem('problems.expected', token.line, { text });
  return token;
}

/** Takes the next token if it is this text, and says whether it was. */
export function takeIfNext(reader: Reader, text: string): boolean {
  if (!isNext(reader, text)) return false;
  reader.next += 1;
  return true;
}

/** Takes a name, like `forward` or `i`. */
export function takeName(reader: Reader): Token {
  const token = take(reader);
  if (token.kind !== 'name') {
    throw new CodeProblem('problems.unexpected', token.line, { text: token.text });
  }
  return token;
}

/** Goes one level deeper for `read`, and comes back after. Too deep is a problem. */
export function deeper<Result>(reader: Reader, line: number, read: () => Result): Result {
  if (reader.depth >= MOST_DEPTH) throw new CodeProblem('problems.tooDeep', line);
  reader.depth += 1;
  const result = read();
  reader.depth -= 1;
  return result;
}

/** Reads items up to the closing sign, with a comma between each, like `1, 2, 3]`. */
export function readUntil<Item>(reader: Reader, closing: string, readItem: () => Item): Item[] {
  const items: Item[] = [];
  while (!takeIfNext(reader, closing)) {
    if (items.length > 0) takeText(reader, ',');
    items.push(readItem());
  }
  return items;
}
