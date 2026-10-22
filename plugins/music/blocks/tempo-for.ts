import { defineBlock } from '@rbs/plugin-api';
import { TEMPO_SLOTS } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { settingsOf } from '../player';
import { runMouthWith } from '../run-mouth-with';
import { quarterNotesPerMinute, tempoAt } from '../thread-state';

export default defineBlock({
  name: 'tempo-for',
  palette: 'meter',
  shape: 'holder',
  slots: TEMPO_SLOTS,
  mouths: ['do'],
  // Only the notes inside play at this tempo; afterwards the thread goes back to its tempo before (07 §7).
  *run(ctx, { bpm, 'beat-value': beatValue }) {
    const tempo = quarterNotesPerMinute(bpm, noteValueOrFail(ctx, beatValue));
    ctx.send('music.tempoChanged', { thread: ctx.thread.id, bpm: tempo, isMaster: false });
    const signal = yield* runMouthWith(ctx, 'tempo', tempo);
    const after = tempoAt(ctx, settingsOf(ctx), ctx.memory(musicMemory), ctx.now());
    ctx.send('music.tempoChanged', { thread: ctx.thread.id, bpm: after, isMaster: false });
    return signal;
  },
});
