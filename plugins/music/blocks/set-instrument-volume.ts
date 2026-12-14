import { defineBlock } from '@rbs/plugin-api';
import { INSTRUMENT_SLOT, VOLUME_SLOT } from '../block-slots';
import musicMemory from '../memory';

export default defineBlock({
  name: 'set-instrument-volume',
  palette: 'volume',
  shape: 'command',
  slots: { instrument: INSTRUMENT_SLOT, volume: VOLUME_SLOT },
  // From here on, this turtle's notes on this instrument play at this volume instead of the note's.
  // It never changes which instrument plays. The instrument slot makes it load before Play.
  run(ctx, { instrument, volume }) {
    if (typeof instrument !== 'string') return ctx.fail('notInstrument', { value: instrument });
    ctx.memory(musicMemory).instrumentVolumes[instrument] = volume;
  },
});
