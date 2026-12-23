import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import { PITCH_MEASURERS } from '../block-slots';
import { addPitch } from '../add-pitch';
import musicMemory from '../memory';
import { FIRST_PITCH } from '../pitch-names';
import type { PitchValue } from '../pitch-names';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { tuningForBlock } from '../pitch-for-blocks';
import { stepPitch } from '../pitch-moves';

// Outside a note it steps from sol 4; inside, from the last note as written. Steps move through the scale
// as written, and the pitch Holders around (transpose, invert) move the result, as every pitch block's.
function startingPitch(ctx: BlockCtx): PitchValue {
  const thread = ctx.memory(musicMemory);
  if (thread.building === null) return FIRST_PITCH;
  return thread.lastWrittenPitch ?? FIRST_PITCH;
}

export default defineBlock({
  name: 'step-pitch',
  palette: 'pitch',
  shape: 'command',
  slots: {
    steps: { type: 'number', default: 1, rules: { whole: true }, quickPicks: [-2, -1, 1, 2] },
  },
  belongsInside: ['music.note', ...PITCH_MEASURERS],
  // Steps along the key's scale from the last note's written pitch: one step up from sol is la.
  *run(ctx, { steps }) {
    const player = playerForBlock(ctx);
    const pitch = stepPitch(startingPitch(ctx), steps, tuningForBlock(ctx));
    yield* addToNote(player, (note) => {
      addPitch(player, note, pitch);
    });
  },
});
