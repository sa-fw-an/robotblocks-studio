import { subtractFractions } from '@rbs/plugin-api';
import type { BlockCtx, Fraction, MayPause } from '@rbs/plugin-api';
import { findActionStack } from './beat-hooks';
import musicMemory from './memory';
import type { PlannedNote } from './memory';

/** What an action's notes add up to: how many notes, and how many whole notes they last. */
type NoteTally = { notes: number; wholeNotes: Fraction };

/** Runs the action only to count its notes. Its notes are collected, as inside a tie, and never
 * booked, so nothing sounds and the thread's time stays. Music's memory is put back afterwards. */
export function* countNotesIn(ctx: BlockCtx, action: string): MayPause<NoteTally> {
  const top = findActionStack(ctx, action);
  if (top === undefined) return ctx.fail('noAction', { name: action });
  const thread = ctx.memory(musicMemory);
  const kept = { ...thread };
  const collected: PlannedNote[] = [];
  // The blocks inside change copies, so a key, volume or note being built outside stays as it was.
  Object.assign(thread, structuredClone(kept), { tied: collected, isCounting: true });
  yield* ctx.runStack(top);
  const tally = {
    notes: collected.length,
    wholeNotes: subtractFractions(thread.wholeNotesPlayed, kept.wholeNotesPlayed),
  };
  Object.assign(thread, kept);
  return tally;
}
