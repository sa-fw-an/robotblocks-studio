import { defineBlock } from '@rbs/plugin-api';
import { INSTRUMENT_SLOT } from '../block-slots';
import musicMemory from '../memory';

export default defineBlock({
  name: 'instrument-volume',
  palette: 'volume',
  shape: 'value',
  gives: 'number',
  slots: { instrument: INSTRUMENT_SLOT },
  // The volume this turtle's notes on this instrument play at now: its own from `set-instrument-volume`, else the turtle's.
  run(ctx, { instrument }) {
    if (typeof instrument !== 'string') return ctx.fail('notInstrument', { value: instrument });
    const thread = ctx.memory(musicMemory);
    return thread.instrumentVolumes[instrument] ?? thread.volume;
  },
});
