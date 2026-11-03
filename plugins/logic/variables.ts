import { isPlainObject } from '@rbs/plugin-api';
import type { BlockCtx, PlainValue, SlotDefinition, Value } from '@rbs/plugin-api';
import memory from './memory';
import { isSameName, nameKey } from './names';
import { isValue } from './values';

export type VariableInfo = { name: string; startingValue: Value; isJustForThisThread: boolean };

export const VARIABLE_NAME_SLOT = {
  type: 'name',
  default: 'box',
  options: { kind: 'logic.variable' },
} satisfies SlotDefinition;

function isPlainList(plain: PlainValue | undefined): plain is readonly PlainValue[] {
  return Array.isArray(plain);
}

export function readVariableInfo(entry: PlainValue): VariableInfo | undefined {
  if (!isPlainObject(entry)) return undefined;
  const { name, startingValue = 0, justForThisThread = false } = entry;
  if (typeof name !== 'string' || typeof justForThisThread !== 'boolean') return undefined;
  if (!isValue(startingValue)) return undefined;
  return { name, startingValue, isJustForThisThread: justForThisThread };
}

// The variable list comes from the project file, so each entry is checked before use (05 §3.3).
function findVariableInfo(ctx: BlockCtx, name: string): VariableInfo | undefined {
  const logicData = ctx.program.read().pluginData.logic;
  if (!isPlainObject(logicData) || !isPlainList(logicData.variables)) return undefined;
  for (const entry of logicData.variables) {
    const info = readVariableInfo(entry);
    if (info !== undefined && isSameName(info.name, name)) return info;
  }
  return undefined;
}

// Global by default; "just for this thread" keeps one copy per thread (06 §6.2).
function variablesFor(ctx: BlockCtx, info: VariableInfo | undefined): Record<string, Value> {
  if (info?.isJustForThisThread === true) return ctx.memory(memory).variables;
  return ctx.sharedMemory(memory).variables;
}

export function readVariable(ctx: BlockCtx, name: string): Value {
  const info = findVariableInfo(ctx, name);
  const stored = variablesFor(ctx, info)[nameKey(name)];
  if (stored !== undefined) return stored;
  if (info === undefined) return ctx.fail('noVariable', { name });
  return info.startingValue;
}

export function writeVariable(ctx: BlockCtx, name: string, value: Value): void {
  const info = findVariableInfo(ctx, name);
  variablesFor(ctx, info)[nameKey(name)] = value;
}
