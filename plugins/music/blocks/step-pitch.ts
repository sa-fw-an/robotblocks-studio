import { defineBlock } from '@rbs/plugin-api';
import type { BlockCtx } from '@rbs/plugin-api';
import { addPitch } from '../add-pitch';
import musicMemory from '../memory';
import { FIRST_PITCH } from '../pitch-names';
import type { PitchValue } from '../pitch-names';
import { addToNote } from '../play-note';
import { playerForBlock } from '../player';
import { tuningForBlock } from '../pitch-for-blocks';
import { invertPitch, stepPitch } from '../pitch-moves';

// As in v3: outside a note it steps from sol 4; inside, from the last note played, mirrored back when an invert is around.
function startingPitch(ctx: BlockCtx): PitchValue {
  const thread = ctx.memory(musicMemory);
  if (thread.building === null || thread.lastPitch === null) return FIRST_PITCH;
  const tuning = tuningForBlock(ctx);
  let pitch = thread.lastPitch;
  for (const change of thread.pitchChanges) {
    if (change.kind === 'invert') pitch = invertPitch(pitch, change.inversion, tuning);
  }
  return pitch;
}

export default defineBlock({
  name: 'step-pitch',
  palette: 'pitch',
  shape: 'command',
  slots: {
    steps: { type: 'number', default: 1, rules: { whole: true }, quickPicks: [-2, -1, 1, 2] },
  },
  belongsInside: ['music.note'],
  // Steps along the key's scale from the last note's pitch: one step up from sol is la.
  *run(ctx, { steps }) {
    const player = playerForBlock(ctx);
    const thread = ctx.memory(musicMemory);
    const pitch = stepPitch(startingPitch(ctx), steps, tuningForBlock(ctx));
    yield* addToNote(player, (note) => {
      addPitch(player.settings, thread, note, pitch);
    });
  },
});
