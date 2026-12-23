import type { BlockCtx } from '@rbs/plugin-api';
import { collectNotesInside } from './count-notes';
import musicMemory from './memory';
import type { MeasuredPitch } from './memory';
import type { Tuning } from './pitch-hertz';
import { tuningForBlock } from './pitch-for-blocks';

/** The first two pitches in the block's mouth, as the blocks around them change them, and the tuning they play in.
 * Fewer than two turn the block red. Nothing sounds, and the thread stays as it was. */
export function firstTwoPitchesInside(ctx: BlockCtx): {
  from: MeasuredPitch;
  to: MeasuredPitch;
  tuning: Tuning;
} {
  const { pitches, tuning } = ctx.rehearse(function* (trial) {
    const measured: MeasuredPitch[] = [];
    trial.memory(musicMemory).measuredPitches = measured;
    yield* collectNotesInside(trial);
    return { pitches: measured, tuning: tuningForBlock(trial) };
  });
  const [from, to] = pitches;
  if (from === undefined || to === undefined) return ctx.fail('needsTwoPitches');
  return { from, to, tuning };
}
