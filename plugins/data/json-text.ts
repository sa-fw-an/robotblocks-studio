import { fractionToNumber, isFraction, isPlainObject } from '@rbs/plugin-api';
import type { BlockCtx, PlainValue, Value } from '@rbs/plugin-api';

// Like v3, a heap or dictionary goes in and out of blocks as JSON text, so print and plus can use it.
// A fraction is written as a number, as v3 holds every number, so 3 shows as [3], not ["3"].
function withFractionsAsNumbers(_key: string, item: PlainValue): PlainValue {
  return isPlainObject(item) && isFraction(item) ? fractionToNumber(item) : item;
}

/** A heap or dictionary as JSON text, like `[1,"do",3]` or `{"key":0}`. */
export function toJsonText(data: PlainValue): string {
  return JSON.stringify(data, withFractionsAsNumbers);
}

// A number, word or yes/no stays as it is; anything else in the JSON stays as its JSON text.
function toValue(item: unknown): Value {
  if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') {
    return item;
  }
  return JSON.stringify(item);
}

// Only JSON.parse reads the text: nothing in it is ever run (05 §7.4).
function parseJson(ctx: BlockCtx, text: string, failCode: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return ctx.fail(failCode);
  }
}

/** Reads JSON text of a list, like `[1, 2]`, as a heap. Fails kindly with `notAHeap` otherwise. */
export function readHeapText(ctx: BlockCtx, value: Value): Value[] {
  const parsed = typeof value === 'string' ? parseJson(ctx, value, 'notAHeap') : undefined;
  if (!Array.isArray(parsed)) return ctx.fail('notAHeap');
  return parsed.map(toValue);
}

/** Reads JSON text of an object, like `{"a": 1}`, as a dictionary. Fails kindly with `notADictionary` otherwise. */
export function readDictionaryText(ctx: BlockCtx, value: Value): Record<string, Value> {
  const parsed = typeof value === 'string' ? parseJson(ctx, value, 'notADictionary') : undefined;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return ctx.fail('notADictionary');
  }
  const dictionary: Record<string, Value> = {};
  for (const [key, item] of Object.entries(parsed)) dictionary[key] = toValue(item);
  return dictionary;
}
