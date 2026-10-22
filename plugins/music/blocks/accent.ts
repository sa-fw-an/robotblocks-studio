import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';

const LOUDEST = 100;
const WHOLE_PERCENT = 100;

export default defineBlock({
  name: 'accent',
  palette: 'volume',
  shape: 'holder',
  slots: {
    change: {
      type: 'number',
      default: 25,
      rules: { min: -100 },
      quickPicks: [-25, -10, 10, 25, 50],
      whenBroken: 'fix',
    },
  },
  mouths: ['do'],
  // v3's "set relative volume": the notes inside are `change` percent louder, or softer below 0, kept to 0–100.
  *run(ctx, { change }) {
    const volume = (ctx.memory(musicMemory).volume * (WHOLE_PERCENT + change)) / WHOLE_PERCENT;
    return yield* runMouthWith(ctx, 'volume', Math.min(volume, LOUDEST));
  },
});
