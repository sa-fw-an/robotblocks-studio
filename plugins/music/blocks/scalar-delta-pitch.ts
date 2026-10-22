import { defineBlock } from '@rbs/plugin-api';
import { lastTwoSemitones, tuningForBlock } from '../pitch-for-blocks';
import { scaleStepsBetween } from '../scales';

export default defineBlock({
  name: 'scalar-delta-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // v3's "scalar change in pitch": scale steps from the pitch before the last one to the last one, less than 0 going down.
  run(ctx) {
    const pitches = lastTwoSemitones(ctx);
    if (pitches === null) return 0;
    return scaleStepsBetween(pitches.before, pitches.last, tuningForBlock(ctx).scale);
  },
});
