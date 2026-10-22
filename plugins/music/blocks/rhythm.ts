import { defineBlock } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteValueOrFail } from '../note-value';
import { FIRST_PITCH } from '../pitch-names';
import { playNote, startNote } from '../play-note';
import { playerForBlock } from '../player';

export default defineBlock({
  name: 'rhythm',
  palette: 'rhythm',
  shape: 'command',
  slots: {
    count: { type: 'number', default: 3, rules: { min: 1, whole: true }, quickPicks: [2, 3, 4, 8] },
    value: noteValueSlot('1/4'),
  },
  // Plays this many notes of one value on sol 4, or on the drum `set-drum` picked, as v3's rhythm does.
  *run(ctx, { count, value }) {
    const noteValue = noteValueOrFail(ctx, value);
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    for (let played = 0; played < count; played++) {
      const built = startNote(thread, noteValue);
      addPitch(player.settings, thread, built, FIRST_PITCH);
      yield* playNote(player, built);
    }
  },
});
