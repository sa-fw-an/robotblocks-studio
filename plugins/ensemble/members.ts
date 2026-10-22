import type { BlockCtx, BlockId, SlotDefinitions } from '@rbs/plugin-api';
import type { DataService } from '../data/services';
import type { TurtleService } from '../turtle/services';
import memory from './memory';

/** One turtle of the ensemble: a start stack, and its name. */
export type Member = { stack: BlockId; name: string };

// v3's default turtle name.
export const THREAD_NAME_SLOTS = {
  name: { type: 'text', default: 'Yertle' },
} satisfies SlotDefinitions;

function namedStacks(ctx: BlockCtx): Member[] {
  const renamed = ctx.sharedMemory(memory).names;
  return ctx.findStacks('logic.start').map((found) => {
    const slotName = typeof found.slots.name === 'string' ? found.slots.name : '';
    return { stack: found.id, name: renamed[found.id] ?? slotName };
  });
}

/** Every start stack, in stack order. A second stack with the same name is "name 2", a third "name 3" (11 §9). */
export function listMembers(ctx: BlockCtx): Member[] {
  const counts = new Map<string, number>();
  return namedStacks(ctx).map((member) => {
    const count = (counts.get(member.name) ?? 0) + 1;
    counts.set(member.name, count);
    if (count === 1) return member;
    return { ...member, name: `${member.name} ${String(count)}`.trim() };
  });
}

/** The turtle with this name. Stops the thread kindly if there is none, as v3 says "Cannot find turtle". */
export function findMember(ctx: BlockCtx, name: string): Member {
  const found = listMembers(ctx).find((member) => member.name === name);
  return found ?? ctx.fail('noThread', { name });
}

/** The turtle service. Stops the thread kindly when the turtle plugin is off. */
export function turtleServiceOf(ctx: BlockCtx): TurtleService {
  return ctx.service<TurtleService | undefined>('turtle') ?? ctx.fail('needsTurtle');
}

/** The data service. Stops the thread kindly when the data plugin is off. */
export function dataServiceOf(ctx: BlockCtx): DataService {
  return ctx.service<DataService | undefined>('data') ?? ctx.fail('needsData');
}

/** The stack whose turtle this thread drives: its own, unless `as-thread` lent it another. */
export function ownStack(ctx: BlockCtx): BlockId {
  return ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.stack;
}
