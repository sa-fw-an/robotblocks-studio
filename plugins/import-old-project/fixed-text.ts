import { docksOf, findBlock, startTurtleName } from './conversion';
import type { Conversion } from './conversion';
import { isLiteral, readLiteral } from './old-values';

function isNumberText(text: string): boolean {
  return text.trim() !== '' && Number.isFinite(Number(text));
}

/** The text of the old literal block at this dock, like a word or a number. Undefined for anything else. */
export function literalAt(conversion: Conversion, dock: number | null): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined || !isLiteral(block.name)) return undefined;
  const value = readLiteral(block.name, block.value);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

// The old plus joins words; it adds numbers, which are left to our plus block while running.
function joinedText(
  conversion: Conversion,
  dock: number | null,
  depth: number,
): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return undefined;
  const parts = docksOf(block).map((part) => fixedText(conversion, part, depth + 1));
  if (parts.some((part) => part === undefined)) return undefined;
  const texts = parts.filter((part) => part !== undefined);
  return texts.every(isNumberText) ? undefined : texts.join('');
}

// A broken file could plug a plus into itself; real projects join only a few words.
const MOST_JOINS = 100;

/** The text an old value block always gives, known while converting: a word or number, the turtle's
 * own name in a start stack that names it, or the old plus joining those. Undefined otherwise. */
export function fixedText(
  conversion: Conversion,
  dock: number | null,
  depth = 0,
): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined || depth > MOST_JOINS) return undefined;
  if (isLiteral(block.name)) return literalAt(conversion, dock);
  if (block.name === 'turtlename') return startTurtleName(conversion);
  const isPlus = block.name === 'plus' || block.name === 'plus2';
  return isPlus ? joinedText(conversion, dock, depth) : undefined;
}
