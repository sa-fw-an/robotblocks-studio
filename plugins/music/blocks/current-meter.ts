import { defineBlock, fractionToText } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { settingsOf } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'current-meter',
  palette: 'meter',
  shape: 'value',
  gives: 'text',
  // Written like the meter setting, as 4/4. A beat value that isn't 1 over a number, like 3/8, shows as 2 × 3/8.
  run(ctx) {
    const { beatsPerBar, beatValue } = meterOf(settingsOf(ctx), ctx.memory(musicMemory));
    if (beatValue.top === 1) return `${String(beatsPerBar)}/${String(beatValue.bottom)}`;
    return `${String(beatsPerBar)} × ${fractionToText(beatValue)}`;
  },
});
