import { isList, isPlainObject, nameKey } from '@rbs/plugin-api';
import type { BlockCtx, PlainValue, SlotDefinition, Value } from '@rbs/plugin-api';
import memory from './memory';
import { isSameName } from './names';
import { isValue } from './values';

export type VariableInfo = { name: string; startingValue: Value; isJustForThisThread: boolean };

export const VARIABLE_NAME_SLOT = {
  type: 'name',
  default: 'box',
  options: { kind: 'logic.variable' },
} satisfies SlotDefinition;

// The variable list comes from a project file, so each entry is checked before use.
/** The saved variable list in logic's plugin data, or none when it isn't a list. */
export function savedVariableList(logicData: PlainValue | undefined): readonly PlainValue[] {
  if (!isPlainObject(logicData)) return [];
  const variables = logicData.variables;
  return isList(variables) ? variables : [];
}

export function readVariableInfo(entry: PlainValue): VariableInfo | undefined {
  if (!isPlainObject(entry)) return undefined;
  const { name, startingValue = 0, justForThisThread = false } = entry;
  if (typeof name !== 'string' || typeof justForThisThread !== 'boolean') return undefined;
  if (!isValue(startingValue)) return undefined;
  return { name, startingValue, isJustForThisThread: justForThisThread };
}

function findVariableInfo(ctx: BlockCtx, name: string): VariableInfo | undefined {
  for (const entry of savedVariableList(ctx.program.read().pluginData.logic)) {
    const info = readVariableInfo(entry);
    if (info !== undefined && isSameName(info.name, name)) return info;
  }
  return undefined;
}

// Global by default; "just for this thread" keeps one copy per thread.
function variablesFor(ctx: BlockCtx, info: VariableInfo | undefined): Record<string, Value> {
  if (info?.isJustForThisThread === true) return ctx.memory(memory).variables;
  return ctx.sharedMemory(memory).variables;
}

// This name would change how every object works, so a variable can't have it.
const RESERVED_NAME = '__proto__';

export function readVariable(ctx: BlockCtx, name: string): Value {
  const info = findVariableInfo(ctx, name);
  const variables = variablesFor(ctx, info);
  const key = nameKey(name);
  // Only the variables' own entries, so a name like "constructor" never finds Object's.
  const stored = Object.hasOwn(variables, key) ? variables[key] : undefined;
  if (stored !== undefined) return stored;
  if (info === undefined) return ctx.fail('noVariable', { name });
  return info.startingValue;
}

export function writeVariable(ctx: BlockCtx, name: string, value: Value): void {
  const key = nameKey(name);
  if (key === RESERVED_NAME) ctx.fail('reservedName', { name });
  const info = findVariableInfo(ctx, name);
  variablesFor(ctx, info)[key] = value;
}
