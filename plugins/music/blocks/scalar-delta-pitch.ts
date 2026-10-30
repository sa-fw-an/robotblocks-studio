import { defineBlock } from '@rbs/plugin-api';
import { playedNotesMemory, tuningForBlock } from '../pitch-for-blocks';
import { placeOnScale } from '../scale-places';
import { scaleStepsBetween } from '../scales';

export default defineBlock({
  name: 'scalar-delta-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // Scale steps from the pitch before the last one to the last one, less than 0 going down.
  run(ctx) {
    const { lastPitch, pitchBeforeLast } = playedNotesMemory(ctx);
    if (lastPitch === null || pitchBeforeLast === null) return 0;
    const tuning = tuningForBlock(ctx);
    const before = placeOnScale(pitchBeforeLast, tuning) ?? 0;
    return scaleStepsBetween(before, placeOnScale(lastPitch, tuning) ?? 0, tuning.scale);
  },
});
