import { defineBlock } from '@rbs/plugin-api';
import { addHertz, addPitch } from '../add-pitch';
import { PITCH_SLOT } from '../block-slots';
import musicMemory from '../memory';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { readPitch } from '../pitch-value';

export default defineBlock({
  name: 'pitch',
  palette: 'pitch',
  shape: 'command',
  slots: { pitch: PITCH_SLOT },
  belongsInside: ['music.note'],
  *run(ctx, { pitch }) {
    const read = readPitch(pitch);
    if (read === undefined) return ctx.fail('notPitch', { value: pitch });
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    yield* addToNote(player, (note) => {
      if (typeof read === 'number') addHertz(thread, note, read);
      else addPitch(player.settings, thread, note, read);
    });
  },
});
