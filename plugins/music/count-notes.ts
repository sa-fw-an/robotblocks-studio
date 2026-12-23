import { subtractFractions } from '@rbs/plugin-api';
import type { BlockCtx, Fraction, MayPause } from '@rbs/plugin-api';
import { findActionStack } from './beat-hooks';
import musicMemory from './memory';
import type { PlannedNote } from './memory';

/** What an action's notes, or the notes in a mouth, add up to: how many notes, and how many whole notes they last. */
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

/** Runs the block's mouth in a rehearsal and gives back the notes in it, collected as inside a tie, so not one is booked. */
export function* collectNotesInside(trial: BlockCtx): MayPause<PlannedNote[]> {
  const collected: PlannedNote[] = [];
  // Without a note being built, a pitch in the mouth counts as a note of its own, and none goes to a mode or a drum.
  Object.assign(trial.memory(musicMemory), {
    tied: collected,
    isCounting: true,
    building: null,
    definingMode: null,
    mappingDrum: null,
  });
  yield* trial.runMouth('do');
  return collected;
}

/** Counts the notes in the block's mouth. The thread stays as it was. */
export function countNotesInside(ctx: BlockCtx): NoteTally {
  return ctx.rehearse(function* (trial) {
    const before = trial.memory(musicMemory).wholeNotesPlayed;
    const notes = yield* collectNotesInside(trial);
    const after = trial.memory(musicMemory).wholeNotesPlayed;
    return { notes: notes.length, wholeNotes: subtractFractions(after, before) };
  });
}
