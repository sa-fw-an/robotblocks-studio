import { defineBlock } from '@rbs/plugin-api';
import { playedNotesMemory, tuningForBlock } from '../pitch-for-blocks';
import { placeOnScale } from '../scale-places';
import { scaleStepsBetween } from '../scales';

export default defineBlock({
  name: 'scalar-delta-pitch',
  palette: 'pitch',
  shape: 'value',
  gives: 'number',
  // Scale steps from the pitch before the last one to the last one, as written, less than 0 going down.
  run(ctx) {
    const { lastWrittenPitch, writtenBeforeLast } = playedNotesMemory(ctx);
    if (lastWrittenPitch === null || writtenBeforeLast === null) return 0;
    const tuning = tuningForBlock(ctx);
    const before = placeOnScale(writtenBeforeLast, tuning) ?? 0;
    return scaleStepsBetween(before, placeOnScale(lastWrittenPitch, tuning) ?? 0, tuning.scale);
  },
});
