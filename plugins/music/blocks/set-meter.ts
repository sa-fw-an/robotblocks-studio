import { defineBlock, fractionToText } from '@rbs/plugin-api';
import { meterStartAt } from '../bar-place';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { settingsOf } from '../player';
import { isSameMeter, meterOf } from '../thread-state';

export default defineBlock({
  name: 'set-meter',
  palette: 'meter',
  shape: 'command',
  slots: {
    beats: { type: 'number', default: 4, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4, 6] },
    value: noteValueSlot('1/4'),
  },
  run(ctx, { beats, value }) {
    // A saved value skips the slot's rules, and a bar without whole beats would stop a later block instead.
    if (beats < 1) return ctx.fail('tooSmall', { value: beats });
    if (!Number.isInteger(beats)) return ctx.fail('needsWhole', { value: beats });
    const beatValue = noteValueOrFail(ctx, value);
    const thread = ctx.memory(musicMemory);
    const meter = { beatsPerBar: beats, beatValue };
    const meterBefore = meterOf(settingsOf(ctx), thread);
    // Setting the same meter again, like in a repeat, doesn't cut the bar short.
    if (!isSameMeter(meter, meterBefore)) {
      thread.meterStart = meterStartAt(thread.wholeNotesPlayed, thread, meterBefore);
    }
    thread.meter = meter;
    ctx.send('music.meterChanged', {
      thread: ctx.thread.id,
      beatsPerBar: beats,
      beatValue: fractionToText(beatValue),
    });
  },
});
