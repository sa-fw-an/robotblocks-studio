import type { BlockCtx, BlockId, SlotDefinitions } from '@rbs/plugin-api';
import type { DataService } from '../data/services';
import type { MusicService, PlayedSoFar } from '../music/services';
import type { TurtleService } from '../turtle/services';
import memory from './memory';

/** One turtle of the ensemble: a start stack, and its name. */
export type Member = { stack: BlockId; name: string };

// The turtle name used when none is given.
export const THREAD_NAME_SLOTS = {
  name: { type: 'text', default: 'Yertle' },
} satisfies SlotDefinitions;

/** Names each start stack, in stack order: its new name from `set-name`, else its start block's.
 * A second stack with the same name is "name 2", a third "name 3" (11 §9). */
export function nameMembers(
  starts: readonly Member[],
  newNames: Readonly<Record<string, string>>,
): Member[] {
  const counts = new Map<string, number>();
  return starts.map((start) => {
    const name = newNames[start.stack] ?? start.name;
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    if (count === 1) return { stack: start.stack, name };
    return { stack: start.stack, name: `${name} ${String(count)}`.trim() };
  });
}

/** Every start stack, in stack order, by the name its turtle goes by. */
export function listMembers(ctx: BlockCtx): Member[] {
  const starts = ctx.findStacks('logic.start').map((found) => ({
    stack: found.id,
    name: typeof found.slots.name === 'string' ? found.slots.name : '',
  }));
  return nameMembers(starts, ctx.sharedMemory(memory).names);
}

/** The turtle with this name. Stops the thread kindly if there is none, with "Cannot find turtle". */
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

/** What the turtle with this name has played so far. Stops the thread kindly when music is off or that turtle isn't running now. */
export function playedBy(ctx: BlockCtx, name: string): PlayedSoFar {
  const member = findMember(ctx, name);
  const music = ctx.service<MusicService | undefined>('music') ?? ctx.fail('needsMusic');
  const thread = ctx.listThreads().find((status) => status.stack === member.stack);
  const played = thread === undefined ? undefined : music.readPlayed(ctx, thread.id);
  return played ?? ctx.fail('notRunning', { name });
}

/** The stack whose turtle this thread drives: its home stack, unless `as-thread` lent it another. */
export function ownStack(ctx: BlockCtx): BlockId {
  return ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
}
