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
  met: Set<number | null>,
): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return undefined;
  const parts = docksOf(block).map((part) => fixedText(conversion, part, met));
  if (parts.some((part) => part === undefined)) return undefined;
  const texts = parts.filter((part) => part !== undefined);
  return texts.every(isNumberText) ? undefined : texts.join('');
}

// Real projects join only a few words.
const MOST_JOINED_BLOCKS = 1000;

/** The text an old value block always gives, known while converting: a word or number, the turtle's
 * own name in a start stack that names it, or the old plus joining those. Undefined otherwise. */
export function fixedText(
  conversion: Conversion,
  dock: number | null,
  met = new Set<number | null>(),
): string | undefined {
  const block = findBlock(conversion, dock);
  // A block is plugged into one place only, so a file that gives it twice is broken, and could go round for ever.
  if (block === undefined || met.has(dock) || met.size >= MOST_JOINED_BLOCKS) return undefined;
  met.add(dock);
  if (isLiteral(block.name)) return literalAt(conversion, dock);
  if (block.name === 'turtlename') return startTurtleName(conversion);
  const isPlus = block.name === 'plus' || block.name === 'plus2';
  return isPlus ? joinedText(conversion, dock, met) : undefined;
}
