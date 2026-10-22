import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { INSTRUMENT_SETTING } from '../settings';

export default defineBlock({
  name: 'set-default-instrument',
  palette: 'tone',
  shape: 'command',
  slots: { instrument: { type: 'sound.instrument', default: INSTRUMENT_SETTING.default } },
  // From here on, this turtle's notes play with this instrument, except inside a `set-instrument`, as in v3.
  run(ctx, { instrument }) {
    if (typeof instrument !== 'string') return ctx.fail('notInstrument', { value: instrument });
    ctx.memory(musicMemory).defaultInstrument = instrument;
  },
});
