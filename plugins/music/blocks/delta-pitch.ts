import { defineBlock } from '@rbs/plugin-api';
import { lastTwoSemitones } from '../pitch-for-blocks';

export default defineBlock({
  name: 'delta-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // Semitones from the pitch before the last one up to the last one: 0 until two pitches have played.
  run(ctx) {
    const pitches = lastTwoSemitones(ctx);
    return pitches === null ? 0 : pitches.last - pitches.before;
  },
});
