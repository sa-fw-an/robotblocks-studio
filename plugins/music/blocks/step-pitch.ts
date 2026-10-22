import { defineBlock } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import musicMemory from '../memory';
import { FIRST_PITCH } from '../pitch-names';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { stepPitch } from '../pitch-moves';
import { tuningOf } from '../thread-state';

export default defineBlock({
  name: 'step-pitch',
  palette: 'pitch',
  shape: 'command',
  slots: {
    steps: { type: 'number', default: 1, rules: { whole: true }, quickPicks: [-2, -1, 1, 2] },
  },
  belongsInside: ['music.note'],
  // Steps along the key's scale from the last pitch: one step up from sol is la.
  *run(ctx, { steps }) {
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const last = thread.lastPitch ?? FIRST_PITCH;
    const pitch = stepPitch(last, steps, tuningOf(player.settings, thread));
    yield* addToNote(player, (note) => {
      addPitch(player.settings, thread, note, pitch);
    });
  },
});
