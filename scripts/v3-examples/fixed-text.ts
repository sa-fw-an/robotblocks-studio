import { docksOf, findBlock } from './conversion.ts';
import type { Conversion } from './conversion.ts';
import type { V3Block } from './read-v3-file.ts';
import { isLiteral, readLiteral } from './v3-literals.ts';

function isNumberText(text: string): boolean {
  return text.trim() !== '' && Number.isFinite(Number(text));
}

function literalText(block: V3Block): string | undefined {
  const value = readLiteral(block.name, block.value);
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

// v3's plus joins words; it adds numbers, which are left to our plus block while running.
function joinedText(conversion: Conversion, dock: number | null): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return undefined;
  const parts = docksOf(block).map((part) => fixedText(conversion, part));
  if (parts.some((part) => part === undefined)) return undefined;
  const texts = parts.filter((part) => part !== undefined);
  return texts.every(isNumberText) ? undefined : texts.join('');
}

/** The text a v3 value block always gives, known while converting: a word or number, the turtle's
 * own name in a start stack that names it, or v3's plus joining those. Undefined otherwise. */
export function fixedText(conversion: Conversion, dock: number | null): string | undefined {
  const block = findBlock(conversion, dock);
  if (block === undefined) return undefined;
  if (isLiteral(block.name)) return literalText(block);
  if (block.name === 'turtlename') {
    const name = conversion.start?.slots?.name;
    return typeof name === 'string' ? name : undefined;
  }
  const isPlus = block.name === 'plus' || block.name === 'plus2';
  return isPlus ? joinedText(conversion, dock) : undefined;
}
