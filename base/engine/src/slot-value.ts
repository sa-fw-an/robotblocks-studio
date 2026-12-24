import {
  exactFraction,
  fractionToNumber,
  fractionToText,
  isFraction,
  isList,
  readFraction,
} from '@rbs/plugin-api';
import type {
  AnySlotValues,
  BlockDefinition,
  Fraction,
  ProjectSlotValue,
  SlotDefinition,
  SlotRules,
  Value,
} from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';
import type { EngineFailureCode } from './block-failure';

// Infinity and NaN are not numbers any block can use, so they fail as words would.
function checkFinite(number: number): number {
  if (!Number.isFinite(number)) throw new BlockFailure('needsNumber', { value: String(number) });
  return number;
}

function toNumber(value: Value): number {
  if (typeof value === 'number') return checkFinite(value);
  if (isFraction(value)) return fractionToNumber(value);
  const read = typeof value === 'string' ? readFraction(value) : undefined;
  if (read === undefined) throw new BlockFailure('needsNumber', { value });
  return fractionToNumber(read);
}

function toFraction(value: Value): Fraction | number {
  if (isFraction(value)) return value;
  if (typeof value === 'number') return exactFraction(checkFinite(value)) ?? value;
  const read = typeof value === 'string' ? readFraction(value) : undefined;
  if (read === undefined) throw new BlockFailure('needsNumber', { value });
  return read;
}

function toText(value: Value): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (isFraction(value)) return fractionToText(value);
  // Fixed words, not translated, so a program acts the same in every language.
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  throw new BlockFailure('needsText', { value });
}

function toYesNo(value: Value): boolean {
  if (typeof value === 'boolean') return value;
  throw new BlockFailure('needsYesNo', { value });
}

// Turns a value into what the slot type promises the block.
function convertForSlot(slot: SlotDefinition, value: Value): Value {
  switch (slot.type) {
    case 'number':
      return toNumber(value);
    case 'fraction':
      return toFraction(value);
    case 'text':
    case 'dropdown':
    case 'name':
      return toText(value);
    case 'yes-no':
      return toYesNo(value);
    default:
      return value;
  }
}

export function readSavedValue(slot: SlotDefinition, saved: ProjectSlotValue): Value {
  if (saved === null || isList(saved)) {
    throw new Error(`A slot of type ${slot.type} can't hold ${JSON.stringify(saved)}`);
  }
  return convertForSlot(slot, saved);
}

function numberIn(value: Value): number | undefined {
  if (typeof value === 'number') return value;
  if (isFraction(value)) return fractionToNumber(value);
  return undefined;
}

function findBrokenRule(rules: SlotRules, value: Value): EngineFailureCode | undefined {
  if (rules.allowed !== undefined && !rules.allowed.includes(value)) return 'notAllowed';
  if (rules.notEmpty === true && value === '') return 'empty';
  const number = numberIn(value);
  return number === undefined ? undefined : findBrokenNumberRule(rules, number);
}

function findBrokenNumberRule(rules: SlotRules, number: number): EngineFailureCode | undefined {
  if (rules.min !== undefined && number < rules.min) return 'tooSmall';
  if (rules.more !== undefined && number <= rules.more) return 'tooSmall';
  if (rules.max !== undefined && number > rules.max) return 'tooBig';
  if (rules.whole === true && !Number.isInteger(number)) return 'needsWhole';
  return undefined;
}

function fixNumber(rules: SlotRules, number: number): number {
  let fixed = rules.whole === true ? Math.round(number) : number;
  if (rules.min !== undefined) fixed = Math.max(fixed, rules.min);
  if (rules.max !== undefined) fixed = Math.min(fixed, rules.max);
  return fixed;
}

// A plugged value is checked against the slot rules when the block runs.
export function checkPluggedValue(slot: SlotDefinition, value: Value): Value {
  const converted = convertForSlot(slot, value);
  const broken = slot.rules === undefined ? undefined : findBrokenRule(slot.rules, converted);
  if (slot.rules === undefined || broken === undefined) return converted;
  if (slot.whenBroken === 'fix' && typeof converted === 'number') {
    const fixed = fixNumber(slot.rules, converted);
    if (findBrokenRule(slot.rules, fixed) === undefined) return fixed;
  }
  throw new BlockFailure(broken, { value: converted });
}

// A saved value outside its slot's rules, like one typed as code, still runs. When the block then crashes, that value
// is the reason to show.
export function explainCrash(
  definition: BlockDefinition,
  values: AnySlotValues,
  error: unknown,
): unknown {
  if (error instanceof BlockFailure) return error;
  for (const [name, slot] of Object.entries(definition.slots ?? {})) {
    const value = values[name];
    if (slot.rules === undefined || value === undefined || isList(value)) continue;
    const broken = findBrokenRule(slot.rules, value);
    if (broken !== undefined) return new BlockFailure(broken, { value });
  }
  return error;
}
