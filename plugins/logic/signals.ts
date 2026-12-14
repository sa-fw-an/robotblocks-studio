import type { Signal, Value } from '@rbs/plugin-api';
import type { ActionCall } from './memory';
import { isValue } from './values';

// `stop` gives this signal: it leaves the loop or action it is in.
export const BREAK = 'break';

// A `do` that ends its action gives this signal: run this call next, in place of the one ending.
export function nextCallSignal(call: ActionCall): Signal {
  return { callNext: call.action, inputs: call.inputs, depth: call.depth };
}

export function readNextCall(signal: Signal | undefined): ActionCall | undefined {
  if (typeof signal !== 'object') return undefined;
  const { callNext, inputs, depth } = signal;
  if (typeof callNext !== 'string' || !Array.isArray(inputs)) return undefined;
  if (typeof depth !== 'number') return undefined;
  return { action: callNext, inputs: inputs.filter(isValue), depth };
}

export function readReturnValue(signal: Signal | undefined): Value | undefined {
  if (typeof signal !== 'object') return undefined;
  const value = signal.return;
  if (value === undefined || !isValue(value)) return undefined;
  return value;
}
