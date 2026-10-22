import { defineBlock } from '@rbs/plugin-api';
import { TEMPO_SLOTS } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { quarterNotesPerMinute } from '../thread-state';

export default defineBlock({
  name: 'master-tempo',
  palette: 'meter',
  shape: 'command',
  slots: TEMPO_SLOTS,
  // Every thread that hasn't set its own tempo follows it from its next note on (07 §7).
  run(ctx, { bpm, 'beat-value': beatValue }) {
    const tempo = quarterNotesPerMinute(bpm, noteValueOrFail(ctx, beatValue));
    ctx.sharedMemory(musicMemory).masterTempo.push({ at: ctx.now(), bpm: tempo });
    ctx.send('music.tempoChanged', { thread: ctx.thread.id, bpm: tempo, isMaster: true });
  },
});
