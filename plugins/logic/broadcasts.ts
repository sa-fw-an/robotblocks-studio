import { isPlainObject } from '@rbs/plugin-api';
import type { BlockCtx, BlockId, PlainValue, SlotDefinition, ThreadId } from '@rbs/plugin-api';
import { findAction } from './actions';
import memory from './memory';
import { isSameName } from './names';

// A broadcast is a trigger, not a plugin message: the program talking to itself.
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

type Listener = { action: string; home: BlockId };

/** Starts a listening action as a thread for its home stack, so its blocks drive that stack's turtle. */
export function startListener(ctx: BlockCtx, listener: Listener): ThreadId {
  const action = findAction(ctx, listener.action);
  return ctx.startThread(action.id, { home: listener.home });
}

// Every turtle's blocks run in turns, so a listen near the top of a stack still hears a
// broadcast sent at the same moment by a stack that ran first. The listen block reads these names.
function rememberBroadcast(ctx: BlockCtx, name: string): void {
  const shared = ctx.sharedMemory(memory);
  const isSameTime = shared.latestBroadcasts.time === ctx.now();
  const earlier = isSameTime ? shared.latestBroadcasts.names : [];
  if (earlier.includes(name)) return;
  shared.latestBroadcasts = { time: ctx.now(), names: [...earlier, name] };
}

/** Starts every 'when I receive' stack with this name, then each listening action as its home stack. */
export function broadcast(ctx: BlockCtx, name: string): ThreadId[] {
  rememberBroadcast(ctx, name);
  const receivers = ctx.trigger(BROADCAST_TRIGGER, { name });
  const listeners = ctx.sharedMemory(memory).listeners.filter((listener) => {
    return isSameName(listener.event, name);
  });
  for (const listener of listeners) receivers.push(startListener(ctx, listener));
  return receivers;
}
