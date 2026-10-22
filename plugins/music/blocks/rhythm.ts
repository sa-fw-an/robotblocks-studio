import { defineBlock } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import { noteValueSlot } from '../block-slots';
import musicMemory from '../memory';
import { noteLength } from '../note-length';
import { noteValueOrFail } from '../note-value';
import { FIRST_PITCH } from '../pitch-names';
import { emptyNote, playNote } from '../play-note';
import { playerForBlock } from '../player';

// v3 plays at most 128 notes from one rhythm block.
const MOST_NOTES = 128;

export default defineBlock({
  name: 'rhythm',
  palette: 'rhythm',
  shape: 'command',
  slots: {
    count: {
      type: 'number',
      default: 3,
      rules: { min: 1, max: MOST_NOTES, whole: true },
      quickPicks: [2, 3, 4, 8],
      whenBroken: 'fix',
    },
    value: noteValueSlot('1/4'),
  },
  // As v3's rhythm: notes of one value on sol 4, or the drum `set-drum` picked. Swing changes them; dots don't, and no beat hook starts.
  *run(ctx, { count, value }) {
    const noteValue = noteValueOrFail(ctx, value);
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const hooks = thread.beatHooks;
    thread.beatHooks = [];
    for (let played = 0; played < count; played++) {
      const built = { ...emptyNote(noteLength(thread, noteValue)), beforeSwing: noteValue };
      addPitch(player.settings, thread, built, FIRST_PITCH);
      yield* playNote(player, built);
    }
    thread.beatHooks = hooks;
  },
});
