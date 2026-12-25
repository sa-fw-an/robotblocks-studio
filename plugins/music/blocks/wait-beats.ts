import { defineBlock, multiplyFractions } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { lengthOrFail } from '../note-value';
import { waitNoteValue } from '../play-note';
import { playerForBlock } from '../player';
import { meterOf } from '../thread-state';

export default defineBlock({
  name: 'wait-beats',
  palette: 'rhythm',
  shape: 'command',
  slots: {
    beats: { type: 'fraction', default: 1, rules: { more: 0 }, quickPicks: [1, 2, 4, '1/2'] },
  },
  // Waits this many beats of this turtle's meter, keeping its place in the music exact.
  *run(ctx, { beats }) {
    const player = playerForBlock(ctx);
    const { beatValue } = meterOf(player.settings, ctx.memory(musicMemory));
    yield* waitNoteValue(player, multiplyFractions(lengthOrFail(ctx, beats), beatValue));
  },
});
