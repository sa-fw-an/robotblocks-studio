import { defineBlock, fractionToText } from '@rbs/plugin-api';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';

export default defineBlock({
  name: 'set-meter',
  palette: 'meter',
  shape: 'command',
  slots: {
    beats: { type: 'number', default: 4, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4, 6] },
    value: noteValueSlot('1/4'),
  },
  run(ctx, { beats, value }) {
    const beatValue = noteValueOrFail(ctx, value);
    ctx.memory(musicMemory).meter = { beatsPerBar: beats, beatValue };
    ctx.send('music.meterChanged', {
      thread: ctx.thread.id,
      beatsPerBar: beats,
      beatValue: fractionToText(beatValue),
    });
  },
});
