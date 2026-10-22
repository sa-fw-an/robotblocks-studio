import { defineBlock } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import musicMemory from '../memory';
import { C4_SEMITONE, pitchFromSemitone } from '../pitch-hertz';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { PITCH_NAMES_SETTING } from '../settings';
import { tuningOf } from '../thread-state';

export default defineBlock({
  name: 'pitch-number',
  palette: 'pitch',
  shape: 'command',
  slots: {
    number: { type: 'number', default: 7, rules: { whole: true }, quickPicks: [0, 4, 7, 12] },
  },
  belongsInside: ['music.note'],
  // 0 is C4 and each step is a semitone, as in v3, so 7 is G4.
  *run(ctx, { number }) {
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const style = player.settings.read(PITCH_NAMES_SETTING) === 'letters' ? 'letters' : 'solfege';
    const pitch = pitchFromSemitone(C4_SEMITONE + number, style, tuningOf(player.settings, thread));
    yield* addToNote(player, (note) => {
      addPitch(player.settings, thread, note, pitch);
    });
  },
});
