import type { Signal, Value } from '@rbs/plugin-api';
import { isValue } from './values';

// `stop` gives this signal: it leaves the loop or action it is in (06 §7.2).
export const BREAK = 'break';

export function readReturnValue(signal: Signal | undefined): Value | undefined {
  if (typeof signal !== 'object') return undefined;
  const value = signal.return;
  if (value === undefined || !isValue(value)) return undefined;
  return value;
}
