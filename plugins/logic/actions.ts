import type {
  BlockCtx,
  FoundStack,
  MayPause,
  Signal,
  SlotDefinition,
  SlotDefinitions,
  Value,
} from '@rbs/plugin-api';
import memory from './memory';
import type { ActionCall } from './memory';
import { isSameName } from './names';
import { nextCallSignal, readNextCall } from './signals';

export const ACTION_NAME_SLOT = {
  type: 'name',
  default: 'action',
  options: { kind: 'logic.action' },
} satisfies SlotDefinition;

export const ACTION_CALL_SLOTS = {
  name: ACTION_NAME_SLOT,
  inputs: { type: 'anything', default: 0, many: { min: 0, max: 10, count: 0 } },
} satisfies SlotDefinitions;

function isActionNamed(stack: FoundStack, name: string): boolean {
  const actionName = stack.slots.name;
  return typeof actionName === 'string' && isSameName(actionName, name);
}

/** The action with this name. Stops the thread kindly when there is none, or two. */
export function findAction(ctx: BlockCtx, name: string): FoundStack {
  const [action, ...others] = ctx.findStacks('logic.action').filter((stack) => {
    return isActionNamed(stack, name);
  });
  if (action === undefined) return ctx.fail('noAction', { name });
  if (others.length > 0) return ctx.fail('twoActions', { name });
  return action;
}

function* runCall(ctx: BlockCtx, call: ActionCall): MayPause<Signal | undefined> {
  const calls = ctx.memory(memory).calls;
  calls.push(call);
  const signal = yield* ctx.runStack(call.action);
  calls.pop();
  return signal;
}

// Looked up by name at call time, so an edited action is used on its next call.
export function* runAction(
  ctx: BlockCtx,
  name: string,
  inputs: Value[],
): MayPause<Signal | undefined> {
  const action = findAction(ctx, name).id;
  // The action's blocks run one stack deeper than the block calling it.
  const signal = yield* runCall(ctx, { action, inputs, depth: ctx.stackDepth + 1 });
  let next = readNextCall(signal);
  if (next === undefined) return signal;
  // Each call handed back runs here in turn, so an action that ends by calling itself never gets deeper.
  while (next !== undefined) next = readNextCall(yield* runCall(ctx, next));
  // A `do` gives nothing back, so neither does a call it handed back.
  return undefined;
}

/** A `do` that is the last block of the action it sits in hands its call back to that action's caller. */
export function* callAction(
  ctx: BlockCtx,
  name: string,
  inputs: Value[],
): MayPause<Signal | undefined> {
  const current = ctx.memory(memory).calls.at(-1);
  // Only the run that runAction started reads the handed-back call. Another run of the same
  // action, like an on-every-note one, sits deeper and calls as usual.
  const isHandedBack =
    current !== undefined && current.depth === ctx.stackDepth && ctx.isLastBlockOf(current.action);
  if (!isHandedBack) {
    yield* runAction(ctx, name, inputs);
    return undefined;
  }
  return nextCallSignal({ action: findAction(ctx, name).id, inputs, depth: current.depth });
}
