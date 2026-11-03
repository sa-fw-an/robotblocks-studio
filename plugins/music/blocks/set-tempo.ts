import { defineBlock } from '@rbs/plugin-api';
import { TEMPO_SLOTS } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { quarterNotesPerMinute } from '../thread-state';

export default defineBlock({
  name: 'set-tempo',
  palette: 'meter',
  shape: 'command',
  // Slows the beat to 60 a minute, then plays a note.
  example: {
    name: 'logic.start',
    inside: {
      do: [
        { name: 'music.set-tempo', slots: { bpm: 60 } },
        {
          name: 'music.note',
          inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } }] },
        },
      ],
    },
  },
  slots: TEMPO_SLOTS,
  // Only this thread, from its next note on (11 §9).
  run(ctx, { bpm, 'beat-value': beatValue }) {
    const tempo = quarterNotesPerMinute(bpm, noteValueOrFail(ctx, beatValue));
    ctx.memory(musicMemory).tempo = tempo;
    ctx.send('music.tempoChanged', { thread: ctx.thread.id, bpm: tempo, isMaster: false });
  },
});
