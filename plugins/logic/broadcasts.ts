import { isPlainObject } from '@rbs/plugin-api';
import type { BlockCtx, PlainValue, SlotDefinition, ThreadId } from '@rbs/plugin-api';
import { findAction } from './actions';
import memory from './memory';
import { isSameName } from './names';

// A broadcast is a trigger, not a plugin message: the program talking to itself (06 §6.4).
export const BROADCAST_TRIGGER = 'logic.broadcast';

export const BROADCAST_NAME_SLOT = {
  type: 'name',
  default: 'go',
  options: { kind: 'logic.broadcast' },
} satisfies SlotDefinition;

export function isBroadcastNamed(data: PlainValue, name: string): boolean {
  if (!isPlainObject(data)) return false;
  return typeof data.name === 'string' && isSameName(data.name, name);
}

/** Starts every 'when I receive' stack with this name, then each listening action as its home stack. */
export function broadcast(ctx: BlockCtx, name: string): ThreadId[] {
  const receivers = ctx.trigger(BROADCAST_TRIGGER, { name });
  const listeners = ctx.sharedMemory(memory).listeners.filter((listener) => {
    return isSameName(listener.event, name);
  });
  for (const listener of listeners) {
    const action = findAction(ctx, listener.action);
    receivers.push(ctx.startThread(action.id, { home: listener.home }));
  }
  return receivers;
}
