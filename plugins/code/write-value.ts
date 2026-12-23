import { isList, isPlainObject } from '@rbs/plugin-api';
import type { BlockId, PlainValue, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';

// A key that needs no quotes in a JavaScript object, like `octave`.
const BARE_KEY = /^[A-Za-z_$][\w$]*$/;

const ESCAPES: Record<string, string> = {
  '\\': '\\\\',
  "'": "\\'",
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
};

// Text as a JavaScript string in single quotes, like `'sol'`.
function writeText(text: string): string {
  return `'${text.replace(/[\\'\n\r\t]/g, (character) => ESCAPES[character] ?? character)}'`;
}

function writeKey(key: string): string {
  return BARE_KEY.test(key) ? key : writeText(key);
}

/** A plain value as JavaScript, like `4`, `'1/4'` or `{ name: 'sol', octave: 4 }`. */
export function writeLiteral(value: PlainValue): string {
  if (typeof value === 'string') return writeText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value === null) return 'null';
  if (isList(value)) return `[${value.map(writeLiteral).join(', ')}]`;
  const fields = Object.entries(value).map(
    ([key, field]) => `${writeKey(key)}: ${writeLiteral(field)}`,
  );
  return fields.length === 0 ? '{}' : `{ ${fields.join(', ')} }`;
}

/** The id of the block plugged into a slot, the way the project saves it, or undefined. */
export function pluggedId(value: ProjectSlotValue): BlockId | undefined {
  if (!isPlainObject(value) || !('block' in value)) return undefined;
  return typeof value.block === 'string' ? value.block : undefined;
}

/** Every block plugged into a block's slots, in any order. */
export function listPlugged(block: ProjectBlock): BlockId[] {
  return Object.values(block.slots ?? {}).flatMap((value) => {
    const items = isList(value) ? value : [value];
    return items.flatMap((item) => pluggedId(item) ?? []);
  });
}

/** A slot's value as JavaScript: a plugged block, or each item of a slot that grows, is written by `writeBlock`. */
export function writeSlotValue(
  value: ProjectSlotValue,
  writeBlock: (id: BlockId) => string,
): string {
  const plugged = pluggedId(value);
  if (plugged !== undefined) return writeBlock(plugged);
  if (!isList(value)) return writeLiteral(value);
  const items = value.map((item) => {
    const pluggedItem = pluggedId(item);
    return pluggedItem === undefined ? writeLiteral(item) : writeBlock(pluggedItem);
  });
  return `[${items.join(', ')}]`;
}
