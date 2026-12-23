import { defineBlock } from '@rbs/plugin-api';
import { INSTRUMENT_SLOT } from '../block-slots';
import musicMemory from '../memory';

export default defineBlock({
  name: 'set-default-instrument',
  palette: 'tone',
  shape: 'command',
  slots: { instrument: INSTRUMENT_SLOT },
  // From here on, this turtle's notes play with this instrument, except inside a `set-instrument`.
  run(ctx, { instrument }) {
    if (typeof instrument !== 'string') return ctx.fail('notInstrument', { value: instrument });
    ctx.memory(musicMemory).defaultInstrument = instrument;
  },
});
