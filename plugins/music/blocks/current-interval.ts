import { defineBlock } from '@rbs/plugin-api';
import { intervalName } from '../interval-names';
import musicMemory from '../memory';
import { lastSemitone, tuningForBlock } from '../pitch-for-blocks';
import { intervalInScale } from '../scales';

export default defineBlock({
  name: 'current-interval',
  palette: 'intervals',
  shape: 'value',
  gives: 'text',
  // Names the innermost `scalar-interval` from the last pitch, like P5 for 4 steps up from do, or P1 outside one.
  run(ctx) {
    const steps = ctx.memory(musicMemory).intervals.at(-1) ?? 0;
    const tuning = tuningForBlock(ctx);
    const from = lastSemitone(ctx, tuning);
    return intervalName(steps, intervalInScale(from, tuning.scale, steps) - from);
  },
});
