import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthWith } from '../run-mouth-with';
import { INSTRUMENT_SETTING } from '../settings';

export default defineBlock({
  name: 'set-instrument',
  palette: 'tone',
  shape: 'holder',
  // Plays a note on the violin.
  example: {
    name: 'music.set-instrument',
    slots: { instrument: 'sound.violin' },
    inside: {
      do: [
        {
          name: 'music.note',
          slots: { value: '1/2' },
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: { instrument: { type: 'sound.instrument', default: INSTRUMENT_SETTING.default } },
  mouths: ['do'],
  *run(ctx, { instrument }) {
    if (typeof instrument !== 'string') return ctx.fail('notInstrument', { value: instrument });
    const inUse = ctx.memory(musicMemory).instrumentsInUse;
    const isAdded = !inUse.includes(instrument);
    if (isAdded) inUse.push(instrument);
    const signal = yield* runMouthWith(ctx, 'instrument', instrument);
    // It takes the last instrument off the list, which may be one a set-instrument-volume added.
    if (isAdded) inUse.pop();
    return signal;
  },
});
