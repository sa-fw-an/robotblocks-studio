import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { semitoneOf } from '../pitch-hertz';
import { tuningForBlock } from '../pitch-for-blocks';

export default defineBlock({
  name: 'delta-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // Semitones from the pitch before the last one up to the last one: 0 until two pitches have played.
  run(ctx) {
    const { lastPitch, pitchBeforeLast } = ctx.memory(musicMemory);
    if (lastPitch === null || pitchBeforeLast === null) return 0;
    const tuning = tuningForBlock(ctx);
    return (semitoneOf(lastPitch, tuning) ?? 0) - (semitoneOf(pitchBeforeLast, tuning) ?? 0);
  },
});
