import { defineBlock } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import musicMemory from '../memory';
import { C4_SEMITONE, pitchFromSemitone } from '../pitch-hertz';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { tuningOf } from '../thread-state';

export default defineBlock({
  name: 'pitch-number',
  palette: 'pitch',
  shape: 'command',
  slots: {
    number: { type: 'number', default: 7, rules: { whole: true }, quickPicks: [0, 4, 7, 12] },
  },
  belongsInside: ['music.note'],
  // 0 is C4 and each step is a semitone, as in v3, so 7 is G4. Always named in solfège, so the
  // trace is the same for every user; the pitch-names setting only changes what is shown (12 §11).
  *run(ctx, { number }) {
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const tuning = tuningOf(player.settings, thread);
    const pitch = pitchFromSemitone(C4_SEMITONE + number, 'solfege', tuning);
    yield* addToNote(player, (note) => {
      addPitch(player.settings, thread, note, pitch);
    });
  },
});
