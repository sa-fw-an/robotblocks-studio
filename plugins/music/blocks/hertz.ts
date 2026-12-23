import { defineBlock } from '@rbs/plugin-api';
import { PITCH_MEASURERS } from '../block-slots';
import { addHertz } from '../add-pitch';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'hertz',
  palette: 'pitch',
  shape: 'command',
  // Plays the pitch at 440 hertz, the A that orchestras tune to.
  example: { name: 'music.note', inside: { do: [{ name: 'music.hertz', slots: { hz: 440 } }] } },
  slots: { hz: { type: 'number', default: 392, rules: { more: 0 }, quickPicks: [220, 392, 440] } },
  belongsInside: ['music.note', ...PITCH_MEASURERS],
  // The pitch Holders around it, like transpose, change it too.
  *run(ctx, { hz }) {
    const player = playerForBlock(ctx);
    yield* addToNote(player, (note) => {
      addHertz(player, note, hz);
    });
  },
});
