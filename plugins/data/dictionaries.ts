import type { BlockCtx, SlotDefinitions, Value } from '@rbs/plugin-api';
import memory from './memory';

// The dictionary name used when none is given.
export const DICTIONARY_NAME_SLOTS = {
  name: { type: 'text', default: 'My Dictionary' },
} satisfies SlotDefinitions;

// This name would change how every object works, so it can't be a name or a key.
const RESERVED_KEY = '__proto__';

// Trim, then simple lowercase, so dictionary names match like variable names do (06 §6.2).
function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

/** Stops the thread kindly if this key is the one JavaScript keeps for itself. */
export function checkKey(ctx: BlockCtx, key: string): void {
  if (key === RESERVED_KEY) ctx.fail('reservedName', { key });
}

/** The dictionary with this name, or undefined if nothing was ever set in it. */
export function findDictionary(ctx: BlockCtx, name: string): Record<string, Value> | undefined {
  return ctx.sharedMemory(memory).dictionaries[nameKey(name)];
}

/** The dictionary with this name, made empty the first time. */
export function dictionaryFor(ctx: BlockCtx, name: string): Record<string, Value> {
  const key = nameKey(name);
  checkKey(ctx, key);
  const dictionaries = ctx.sharedMemory(memory).dictionaries;
  const found = dictionaries[key];
  if (found !== undefined) return found;
  const made: Record<string, Value> = {};
  dictionaries[key] = made;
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
