import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'current-meter',
  palette: 'meter',
  shape: 'value',
  gives: 'text',
  // Written as v3 writes it: beats in a bar, a colon, then beats in a whole note, so 3/4 is 3:4 and 6/8 is 6:8.
  run(ctx) {
    const { beatsPerBar, beatValue } = meterOf(settingsOf(ctx), ctx.memory(musicMemory));
    return `${String(beatsPerBar)}:${String(beatValue.bottom / beatValue.top)}`;
  },
});
