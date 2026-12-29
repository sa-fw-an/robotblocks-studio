import type { BlockCtx, BlockId, SlotDefinitions } from '@rbs/plugin-api';
import type { DataService } from '../data/services';
import type { MusicService, PlayedSoFar } from '../music/services';
import type { TurtleService } from '../turtle/services';
import memory from './memory';

/** One turtle of the ensemble: a start stack, and its name. */
export type Member = { stack: BlockId; name: string };

// The turtle name used when none is given.
const DEFAULT_NAME = 'Yertle';

/** The name of a turtle that must be there: the one its start block has. */
export const THREAD_NAME_SLOTS = {
  name: { type: 'text', default: DEFAULT_NAME, options: { kind: 'logic.start' } },
} satisfies SlotDefinitions;

/** A turtle's name that no start block may have yet. */
export const NEW_THREAD_NAME_SLOTS = {
  name: { type: 'text', default: DEFAULT_NAME },
} satisfies SlotDefinitions;

/** Names each start stack, in stack order: its new name from `set-name`, else its start block's.
 * A second stack with the same name is "name 2", a third "name 3". */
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
  return (
    ctx.service<TurtleService | undefined>('turtle') ??
    ctx.fail('needsPlugin', { plugin: 'turtle' })
  );
}

/** The data service. Stops the thread kindly when the data plugin is off. */
export function dataServiceOf(ctx: BlockCtx): DataService {
  return (
    ctx.service<DataService | undefined>('data') ?? ctx.fail('needsPlugin', { plugin: 'data' })
  );
}

/** What the turtle with this name has played: so far, or by its end once it has finished. Stops the thread kindly when music is off or that turtle hasn't started. */
export function playedBy(ctx: BlockCtx, name: string): PlayedSoFar {
  const member = findMember(ctx, name);
  const music =
    ctx.service<MusicService | undefined>('music') ?? ctx.fail('needsPlugin', { plugin: 'music' });
  return music.readPlayedByStack(ctx, member.stack) ?? ctx.fail('notRunning', { name });
}

/** The stack whose turtle this thread drives: its home stack, unless `as-thread` lent it another. */
export function ownStack(ctx: BlockCtx): BlockId {
  return ctx.service<TurtleService | undefined>('turtle')?.drivenStack(ctx) ?? ctx.thread.home;
}
