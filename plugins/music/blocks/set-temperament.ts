import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { semitoneOfSlot, tuningForBlock } from '../pitch-for-blocks';
import { settingsOf } from '../player';
import { CUSTOM_TEMPERAMENT_SETTING } from '../settings';
import { ratiosOf, TEMPERAMENT_NAMES } from '../temperaments';

export default defineBlock({
  name: 'set-temperament',
  palette: 'intervals',
  shape: 'command',
  slots: {
    temperament: { type: 'dropdown', default: 'equal', options: TEMPERAMENT_NAMES },
    base: { type: 'music.pitch', default: { name: 'C', octave: 4 } },
  },
  // From here on, this thread's pitches are tuned in this temperament, counted from the base pitch (07 §8).
  run(ctx, { temperament, base }) {
    const customText = settingsOf(ctx).read(CUSTOM_TEMPERAMENT_SETTING);
    if (ratiosOf(temperament, customText) === undefined) {
      return ctx.fail('notTemperament', { value: temperament });
    }
    const baseSemitone = semitoneOfSlot(ctx, base, tuningForBlock(ctx));
    ctx.memory(musicMemory).temperament = { name: temperament, base: baseSemitone };
  },
});
