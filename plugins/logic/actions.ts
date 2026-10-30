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
import { isSameName } from './names';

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

// Looked up by name at call time, so an edited action is used on its next call (06 §6.3).
export function* runAction(
  ctx: BlockCtx,
  name: string,
  inputs: Value[],
): MayPause<Signal | undefined> {
  const action = findAction(ctx, name);
  const calls = ctx.memory(memory).calls;
  calls.push(inputs);
  const signal = yield* ctx.runStack(action.id);
  calls.pop();
  return signal;
}
