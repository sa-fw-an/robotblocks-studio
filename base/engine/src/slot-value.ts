import {
  fractionFromNumber,
  fractionToNumber,
  fractionToText,
  isFraction,
  readFraction,
} from '@rbs/plugin-api';
import type {
  Fraction,
  PlainValue,
  PluggedBlock,
  ProjectSlotValue,
  SlotDefinition,
  SlotRules,
  Value,
} from '@rbs/plugin-api';
import { BlockFailure } from './block-failure';

export function isPluggedBlock(saved: ProjectSlotValue): saved is PluggedBlock {
  if (typeof saved !== 'object' || saved === null) return false;
  return 'block' in saved && typeof saved.block === 'string' && Object.keys(saved).length === 1;
}

export function isList(saved: ProjectSlotValue): saved is readonly PlainValue[] {
  return Array.isArray(saved);
}

function toNumber(value: Value): number {
  if (typeof value === 'number') return value;
  if (isFraction(value)) return fractionToNumber(value);
  const read = typeof value === 'string' ? readFraction(value) : undefined;
  if (read === undefined) throw new BlockFailure('needsNumber', { value });
  return fractionToNumber(read);
}

function toFraction(value: Value): Fraction {
  if (isFraction(value)) return value;
  if (typeof value === 'number') return fractionFromNumber(value);
  const read = typeof value === 'string' ? readFraction(value) : undefined;
  if (read === undefined) throw new BlockFailure('needsNumber', { value });
  return read;
}

function toText(value: Value): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (isFraction(value)) return fractionToText(value);
  // Fixed words, not translated, so a program acts the same in every language (04 §18).
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  throw new BlockFailure('needsText', { value });
}

function toYesNo(value: Value): boolean {
  if (typeof value === 'boolean') return value;
  throw new BlockFailure('needsYesNo', { value });
}

// Turns a value into what the slot type promises the block (04 §6.1).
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

function findBrokenRule(rules: SlotRules, value: Value): string | undefined {
  if (rules.allowed !== undefined && !rules.allowed.includes(value)) return 'notAllowed';
  if (rules.notEmpty === true && value === '') return 'empty';
  const number = numberIn(value);
  return number === undefined ? undefined : findBrokenNumberRule(rules, number);
}

function findBrokenNumberRule(rules: SlotRules, number: number): string | undefined {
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

// A plugged value is checked against the slot rules when the block runs (04 §5.3).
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
