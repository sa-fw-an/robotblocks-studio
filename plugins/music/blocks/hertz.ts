import { defineBlock } from '@rbs/plugin-api';
import { addHertz } from '../add-pitch';
import musicMemory from '../memory';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'hertz',
  palette: 'pitch',
  shape: 'command',
  slots: { hz: { type: 'number', default: 392, rules: { more: 0 }, quickPicks: [220, 392, 440] } },
  belongsInside: ['music.note'],
  // As in v3, the pitch Holders around it, like transpose, change it too.
  *run(ctx, { hz }) {
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    yield* addToNote(player, (note) => {
      addHertz(player.settings, thread, note, hz);
    });
  },
});
