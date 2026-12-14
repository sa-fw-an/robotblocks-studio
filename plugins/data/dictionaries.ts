import type { BlockCtx, SlotDefinitions, Value } from '@rbs/plugin-api';
import memory from './memory';

// The dictionary name used when none is given.
export const DICTIONARY_NAME_SLOTS = {
  name: { type: 'text', default: 'My Dictionary' },
} satisfies SlotDefinitions;

// This name would change how every object works, so it can't be a name or a key.
const RESERVED_KEY = '__proto__';

// Trim, squash runs of spaces, then simple lowercase, so dictionary names match like variable names do.
function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Stops the thread kindly if this key is the one JavaScript keeps for itself. */
export function checkKey(ctx: BlockCtx, key: string): void {
  if (key === RESERVED_KEY) ctx.fail('reservedName', { key });
}

/** The dictionary with this name, or undefined if nothing was ever set in it. */
export function findDictionary(ctx: BlockCtx, name: string): Record<string, Value> | undefined {
  const dictionaries = ctx.sharedMemory(memory).dictionaries;
  const key = nameKey(name);
  // Only the dictionary's own entries, so a name like "constructor" never finds Object's.
  return Object.hasOwn(dictionaries, key) ? dictionaries[key] : undefined;
}

/** The dictionary with this name, made empty the first time. */
export function dictionaryFor(ctx: BlockCtx, name: string): Record<string, Value> {
  const found = findDictionary(ctx, name);
  if (found !== undefined) return found;
  const made: Record<string, Value> = {};
  replaceDictionary(ctx, name, made);
  return made;
}

/** Puts a whole dictionary under this name, in place of the old one. */
export function replaceDictionary(
  ctx: BlockCtx,
  name: string,
  dictionary: Record<string, Value>,
): void {
  const key = nameKey(name);
  checkKey(ctx, key);
  ctx.sharedMemory(memory).dictionaries[key] = dictionary;
}
